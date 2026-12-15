import type { Env } from './env';
import { json, reply, type Interaction } from './discord';
import { now } from './db';
import { appOut, sign, verify } from './site-core';
import { CLASSES, ROLES, REGIONS, VOICE, parseCharacterName } from './site-data';
import { saveApplication, withdrawApplication } from './site-api';
import { consumeRateLimit280 } from './soft-rate-limit280';
import { primeApplicant, primeApplicationReceipt, type PrimeApplicant } from './prime-discord-intake-account';
import { characterFields, characterSummary, field, input, scheduleFields, scheduleText, select, type Character } from './prime-discord-intake-fields';
import { APPLICATION_SPECS_219 } from './application-specs219';
import { applicationTalentBuilds, type ApplicationTalentBuilds } from './talent-build-attachment';

const PREFIX='primeapp:form:';
const PURPOSE='prime-discord-member-form-v2';
const TTL=1800;
const ack='Joke, troll or abusive applications and voting with multiple accounts can permanently disqualify your account from applications, votes, nominations and reserved names. A permanent denial is final.';
const terms='Submitting saves your Discord account and answers in the Olympus application system for moderator review. Approval is a recruitment decision. Guild verification and in-game invitations are separate.';
const restart='This form expired or your account or application changed. Open My application to continue with the latest version.';
const button=(label:string,id:string,style=2)=>({type:2,label,custom_id:id,style});
const row=(buttons:unknown[])=>({type:1,components:buttons});
const modal=(id:string,title:string,components:unknown[])=>json({type:9,data:{custom_id:id,title,components}});
type Page='character'|'details'|'profile'|'builds';
// Bind each choice to its signed stage. Keep pre-.372 forms valid until their normal expiry.
const plans=[
  {key:'details',submit:'submit',label:'Guild membership only',raidInterest:false,raidLeading:false,raidPings:false},
  {key:'raid',submit:'submit-raid',label:'Membership and raiding, no pings',raidInterest:true,raidLeading:false,raidPings:false},
  {key:'alerts',submit:'submit-alerts',label:'Membership and raiding, ping me for new raids',raidInterest:true,raidLeading:false,raidPings:true},
  {key:'lead',submit:'submit-lead',label:'Membership and raid leading, no pings',raidInterest:true,raidLeading:true,raidPings:false},
  {key:'lead-alerts',submit:'submit-lead-alerts',label:'Membership and raid leading, ping me for new raids',raidInterest:true,raidLeading:true,raidPings:true},
] as const;
const stages=['character','save-character','plans','save-plans',...plans.flatMap(p=>[p.key,p.submit]),'profile','save-profile','builds','save-builds','withdraw','confirm-withdraw'] as const;
export const isPrimeSubmitAction=(action:string)=>plans.some(p=>action.startsWith('form:'+p.submit+':'));
type Stage=typeof stages[number];
type Reference={kind:string;key:string;label:string};
const str=(v:unknown)=>typeof v==='string'?v:'';
const applyURL=(env:Env)=>'https://'+env.SITE_HOST+'/#/apply';
const statusNames:Record<string,string>={submitted:'Submitted',reviewing:'Under review',accepted:'Accepted',declined:'Declined',withdrawn:'Withdrawn'};

function tokenBody(env:Env,i:Interaction,a:PrimeApplicant,stage:Stage,expires:number){
  return JSON.stringify([env.GUILD_ID,i.channel_id,a.id,a.generation,a.incarnation,a.editToken,stage,expires]);
}
async function token(env:Env,i:Interaction,a:PrimeApplicant,stage:Stage){
  const expires=now()+TTL;
  return PREFIX+stage+':'+expires.toString(36)+':'+await sign(env.COOKIE_SECRET,PURPOSE,tokenBody(env,i,a,stage,expires));
}
async function validStage(env:Env,i:Interaction,a:PrimeApplicant):Promise<Stage|null>{
  const match=/^primeapp:form:([a-z-]+):([a-z0-9]{1,8}):([A-Za-z0-9_-]{43})$/.exec(i.data?.custom_id??'');
  if(!match||!stages.includes(match[1] as Stage))return null;
  const stage=match[1] as Stage,expiry=parseInt(match[2],36);
  if(expiry<=now()||expiry>now()+TTL)return null;
  return await verify(env.COOKIE_SECRET,PURPOSE,tokenBody(env,i,a,stage,expiry),match[3])?stage:null;
}
function sharedBody(a:PrimeApplicant){
  const old=a.application?appOut(a.application):null;
  return {...old,position:'member',applicationTrack:'member',targetOffice:null,backups:[],classLead:null,
    fallback:old?.fallback??false,board:false,ack:true,editToken:a.editToken,answers:{...(old?.answers??{})}};
}
/** The website resets specialization on a class change and moves an empty primary build row with the
 * selected character. A real saved build, including an opaque historical code, stays with its owner. */
function adaptCharacterAnswers(env:Env,app:PrimeApplicant['application'],character:Character,answers:Record<string,unknown>):string|null {
  if(!app||app.character===character.character&&app.class===character.class)return null;
  if(app.class!==character.class)delete answers.specialization;
  const reviewBuilds='A talent build is saved for your current main character. Open My application → Talent builds to remove it explicitly before changing that character or class. You can also edit the character and builds together on the Olympus website.';
  if(answers.talentBuild)return reviewBuilds;
  const previous=answers.talentBuilds;
  if(previous==null)return null;
  const context={character:app.character,className:app.class??'',siteHost:env.SITE_HOST,previous};
  const existing=applicationTalentBuilds(previous,context,parseCharacterName);
  if(!existing)return 'Open your website application to review the existing talent build entries before changing your main character.';
  const [main,...alts]=existing.characters;
  if(!main)return null;
  if(main.build30||main.build60)return reviewBuilds;
  const updated={version:1,characters:[{...main,character:character.character,class:character.class},...alts]};
  if(!applicationTalentBuilds(updated,{...context,character:character.character,className:character.class},parseCharacterName)){
    return 'Your main character change conflicts with a saved alternate character. Open My application → Talent builds or edit the characters together on the Olympus website.';
  }
  answers.talentBuilds=updated;
  return null;
}
function isPureMember(a:PrimeApplicant){
  if(!a.application)return true;
  const app=appOut(a.application),track=app.answers.applicationTrack;
  return app.position==='member'&&!app.classLead&&!app.backups.length&&!app.boardAt&&!app.answers.targetOffice&&(!track||track==='member');
}
function available(a:PrimeApplicant){
  return isPureMember(a) && (a.application?['submitted','reviewing'].includes(a.application.status)||a.application.status==='withdrawn'&&a.open:a.open);
}
async function status(env:Env,i:Interaction,a:PrimeApplicant,prefix=''){
  const app=a.application;
  const lines=[prefix,app?'Your application'+(app.character?' for **'+app.character+'**':'')+' is **'+(statusNames[app.status]??'Unavailable')+'**.':
    a.open?'You have no submitted application.':'New applications are closed.'].filter(Boolean);
  if(!available(a))return reply(lines.join('\n')+'\n[Open your application on the Olympus website]('+applyURL(env)+').');
  if(app&&app.status!=='withdrawn'){
    const answers=appOut(app).answers;
    lines.push(answers.raidInterest===true?(answers.raidLeading===true?'Raid leading':'Raiding')+' · alerts '+(answers.raidPings===true?'on':'off'):answers.raidInterest===false?'Guild membership only':'Choose your raid preference when you next edit your character.');
  }
  const buttons=[button(app?.status==='withdrawn'?'Apply again':app?'Edit character & answers':'Start application',await token(env,i,a,'character'),1)];
  if(app&&['submitted','reviewing'].includes(app.status)){
    buttons.push(button('Profile & references',await token(env,i,a,'profile')),button('Talent builds',await token(env,i,a,'builds')),button('Withdraw application',await token(env,i,a,'withdraw'),4));
  }
  return reply(lines.join('\n'),{components:[row(buttons)]});
}
function characterModal(key:string,a:PrimeApplicant){
  const app=a.application?appOut(a.application):null;
  return modal(key,'OLYMPUS PRIME · Character',[
    input('first','Character first name',24,app?.character?.split(' ')[0]??'','2 to 12 letters.',false,true,2),
    input('last','Character last name',24,app?.character?.split(' ')[1]??'','2 to 12 letters.',false,true,2),
    input('level','Current character level',2,app?.answers.characterLevel?String(app.answers.characterLevel):'','Enter a number from 1 to 60.'),
    select('class','Class',[...CLASSES,{key:'undecided',label:'Undecided'}],app?.class),
    select('role','Preferred role',ROLES,app?.role)]);
}
function plansModal(key:string,a:PrimeApplicant,summary:string){
  const app=a.application?appOut(a.application):null;
  const answers=a.application?.status==='withdrawn'?undefined:app?.answers;
  const current=plans.find(p=>p.raidInterest===answers?.raidInterest && p.raidLeading===(answers?.raidLeading===true) && p.raidPings===(answers?.raidPings===true));
  return modal(key,'OLYMPUS PRIME · Membership',[
    input('summary','Character, level, class and role',135,summary,'Keep the four fields separated by |.'),
    select('region','Where do you play from?',REGIONS,app?.region),
    select('plans','Guild membership and raid alerts',plans,current?.key)]);
}
function overview(i:Interaction) {
  const message=i.message as {flags?:number;embeds?:{title?:string;description?:string}[]}|undefined;
  return message && ((message.flags??0)&64) ? message.embeds?.find(e=>e.title===summaryTitle)?.description : undefined;

}
const summaryTitle='Your character selection';
function detailsModal(key:string,a:PrimeApplicant,summary:string){
  const app=a.application?appOut(a.application):null;
  return modal(key,'Submit Member application',[
    input('summary','Character, level, class, role and region',150,summary,'You can correct your character here. Keep the five fields separated by |.'),
    input('schedule','Weekly availability',1100,scheduleText(app?.avail,app?.availTz),'Use your time zone and 24-hour ranges. Example: America/Chicago | Mon 18-21; Sat 9-12.',true),
    select('voice','Can you use voice chat?',VOICE,str(app?.answers.voice)),
    input('experience','Your World of Warcraft experience',1500,str(app?.answers.experience),'Guilds, raids or roles. New players can say so.',true,true,10),
    input('why','Why Olympus? What would you bring?',1500,str(app?.answers.why),'Press Submit to save your application for moderator review.',true,true,10)]);
}
function optionalModal(key:string,page:Page,a:PrimeApplicant){
  const app=appOut(a.application!),ans=app.answers;
  if(page==='builds'){
    const builds=(ans.talentBuilds as ApplicationTalentBuilds|undefined)?.characters??[];
    const line=(idx:number)=>builds[idx]?[builds[idx].character,builds[idx].class,builds[idx].build30,builds[idx].build60].join(' | '):'';
    return modal(key,'Optional talent builds',[
      input('talentBuild','Calculator code or link',512,str(ans.talentBuild),'Paste your primary talent build, or leave this blank.',false,false),
      ...[0,1,2].map((idx)=>input('build'+idx,idx?'Alternate character '+idx:'Primary character',1150,line(idx),
        'Name | class | level 30 build | level 60 build. Leave unused build slots blank.',true,false))]);
  }
  const refs=(ans.references as Reference[]|undefined)??[];
  const specs=APPLICATION_SPECS_219[app.class??'']??[];
  return modal(key,'Optional profile & references',[
    select('specialization','Specialization',[{key:'none',label:'Undecided'},...specs],str(ans.specialization)||'none'),
    input('professions','Professions',160,Array.isArray(ans.professions)?ans.professions.join(', '):'','Separate with commas. Up to two primary professions plus secondary professions.',false,false),
    input('references','References',300,refs.map(r=>r.kind==='discord'?'@'+r.key:r.label).join('\n'),'One character name or Discord @mention / numeric user ID per line, up to three.',true,false),
    input('logs','Logs or armory link',200,str(ans.logs),'Optional https link.',false,false),
    input('extra','Anything else we should know?',1000,str(ans.extra),'Additional notes for the moderators.',true,false)]);
}
function readOptional(i:Interaction,page:Page,a:PrimeApplicant):Record<string,unknown>|string {
  if(page==='profile'){
    const refs=field(i,'references').split(/\n/).map(x=>x.trim()).filter(Boolean).map(label=>{
      const match=/^(?:<@!?(\d{17,20})>|@?(\d{17,20}))$/.exec(label);
      return match?{kind:'discord',key:match[1]??match[2],label:'Discord member'}:{kind:'name',label};
    });
    const spec=field(i,'specialization');
    return {specialization:spec==='none'?'':spec,professions:field(i,'professions').toLowerCase().split(',').map(s=>s.trim().replace(/\s+/g,'_')).filter(Boolean),
      references:refs,logs:field(i,'logs'),extra:field(i,'extra')};
  }
  const characters=[];
  for(const idx of [0,1,2]){
    const value=field(i,'build'+idx);
    if(!value)continue;
    if(idx&&characters.length===0)characters.push({character:a.application!.character,class:a.application!.class,build30:'',build60:''});
    const parts=value.split('|').map(x=>x.trim());
    if(parts.length!==4)return 'Enter each build as character name | class | level 30 build | level 60 build.';
    characters.push({character:parts[0],class:parts[1].toLowerCase(),build30:parts[2],build60:parts[3]});
  }
  return {talentBuild:field(i,'talentBuild'),talentBuilds:{version:1,characters}};
}

export async function handlePrimeDiscordIntake(env:Env,i:Interaction):Promise<Response>{
  const a=await primeApplicant(env,i);
  if(!a)return reply('This account cannot open a PRIME application here. Complete server screening or ask a moderator to check your application access.');
  const id=i.data?.custom_id;
  if(i.type===3&&id==='primeapp:status')return status(env,i,a);
  if(i.type===3&&id==='primeapp:apply'){
    if(a.application||!available(a))return status(env,i,a);
    return characterModal(await token(env,i,a,'save-character'),a);
  }
  const stage=await validStage(env,i,a);
  if(!stage||!available(a))return reply(restart);
  const editOpen=!!a.application&&['submitted','reviewing'].includes(a.application.status);
  if(i.type===3){
    if(stage==='character')return characterModal(await token(env,i,a,'save-character'),a);
    if(stage==='plans'){
      const summary=overview(i);
      if(!summary||typeof characterFields([...summary.split('|'),REGIONS[0]!.key])==='string')return reply(restart);
      return plansModal(await token(env,i,a,'save-plans'),a,summary);
    }
    const chosen=plans.find(p=>p.key===stage);
    if(chosen){
      const summary=overview(i);
      if(!summary||typeof characterFields(summary.split('|'))==='string')return reply(restart);
      return detailsModal(await token(env,i,a,chosen.submit),a,summary);
    }
    if(!editOpen)return reply(restart);
    if(stage==='profile'||stage==='builds')return optionalModal(await token(env,i,a,stage==='profile'?'save-profile':'save-builds'),stage,a);
    if(stage==='withdraw')return reply('Withdraw your current Member application? Moderators will see it as Withdrawn. You can reapply while applications are open.',
      {components:[row([button('Confirm withdrawal',await token(env,i,a,'confirm-withdraw'),4),button('Keep application','primeapp:status')])]});
  }
  if(i.type===5&&stage==='save-character'){
    const parts=['first','last'].map(key=>field(i,key).normalize('NFC'));
    if(!parts.every(p=>/^\p{L}{2,12}$/u.test(p)))return reply('Enter your first and last character names separately, 2 to 12 letters each.');
    const c=characterFields([parts.join(' '),...['level','class','role'].map(key=>field(i,key)),REGIONS[0]!.key]);
    if(typeof c==='string')return reply(c,{components:[row([button('Edit character',await token(env,i,a,'character'))])]});
    return reply('Choose membership alone, raiding or raid leading. These choices express interest and grant no roles or raid seats. Only “ping me” options enable public mentions in #olympus-notices for new guild raid signups. You can change this on your application.',
      {embeds:[{title:summaryTitle,description:[c.character,c.level,c.class,c.role].join(' | ')}],
       components:[row([button('Choose membership',await token(env,i,a,'plans'),1),button('Edit character',await token(env,i,a,'character'))])]});
  }
  if(i.type===5&&stage==='save-plans'){
    const choice=plans.find(item=>item.key===field(i,'plans'));
    if(!choice)return reply('Choose membership only, membership and raiding, or membership and raid leading.');
    const c=characterFields([...field(i,'summary').split('|'),field(i,'region')]);
    if(typeof c==='string')return reply(c,{components:[row([button('Edit character',await token(env,i,a,'character'))])]});
    const specNotice=a.application&&a.application.class!==c.class&&appOut(a.application).answers.specialization
      ? ' Changing class resets your specialization. You can choose a new one under Profile & references.' : '';
    return reply('**'+choice.label+'**\n\n'+ack+'\n\n'+terms+' Optional references, professions and talent builds can be added after submitting.'+specNotice,
      {embeds:[{title:summaryTitle,description:characterSummary(c)}],components:[row([button('I understand · Continue',await token(env,i,a,choice.key),1),button('Edit character',await token(env,i,a,'character'))])]});
  }
  const submitting=plans.find(p=>p.submit===stage);
  if (consumeRateLimit280('primeapp:write:'+a.id,30,60).limited)return reply('Please wait a minute before saving again.');
  const user={discord_id:a.id},receipt=primeApplicationReceipt(env,i,a);
  let saved:Response;
  let classNotice='';
  if(i.type===3&&stage==='confirm-withdraw'&&editOpen){
    saved=await withdrawApplication(env,user,a.editToken,receipt);
  }else if(i.type===5&&submitting){
    const c=characterFields(field(i,'summary').split('|'));
    const schedule=scheduleFields(field(i,'schedule'));
    if(typeof c==='string'||typeof schedule==='string')return reply(typeof c==='string'?c:schedule as string);
    const body=sharedBody(a);
    const resetsSpec=!!a.application&&a.application.class!==c.class&&!!body.answers.specialization;
    const buildIssue=adaptCharacterAnswers(env,a.application,c,body.answers);
    if(buildIssue)return reply(buildIssue,{components:[row([button('My application','primeapp:status')])]});
    if(resetsSpec)classNotice=' Choose a specialization for your new class under My application → Profile & references.';
    saved=await saveApplication(env,user,{...body,character:c.character,class:c.class,role:c.role,region:c.region,...schedule,
      answers:{...body.answers,raidInterest:submitting.raidInterest,raidLeading:submitting.raidLeading,raidPings:submitting.raidPings,
        characterLevel:c.level,voice:field(i,'voice'),experience:field(i,'experience'),why:field(i,'why')}},receipt);
  }else if(i.type===5&&editOpen&&(stage==='save-profile'||stage==='save-builds')){
    const optional=readOptional(i,stage==='save-profile'?'profile':'builds',a);
    if(typeof optional==='string')return reply(optional);
    const body=sharedBody(a);
    saved=await saveApplication(env,user,{...body,answers:{...body.answers,...optional}},receipt);
  }else return reply(restart);
  if(!saved.ok){
    const error=await saved.json<{message?:string}>();
    return reply(error.message??restart);
  }
  const result=stage==='confirm-withdraw'?'Your Member application was withdrawn.':submitting?'Your Member application was saved for moderator review.':'Your application changes were saved.';
  return reply(result+classNotice,{components:[row([button('My application','primeapp:status',1)])]});
}
