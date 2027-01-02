-- Actual table observation, including empty ranks. Constants never fabricate an observation.
local C = OlympusVerifyNativeRankConstants
local R = {}
OlympusVerifyNativeRanks = R
local function readable(value)
  if type(issecretvalue)=="function" then local ok,secret=pcall(issecretvalue,value);if not ok or secret then return nil end end
  return value
end
local function read(fn,...)
  if type(fn)~="function" then return nil end
  local ok,value=pcall(fn,...);if not ok then return nil end;return readable(value)
end
function R.Copy(value)
  if type(value)~="table" or getmetatable(value)~=nil or readable(rawget(value,"version"))~=1 or type(value.names)~="table" or getmetatable(value.names)~=nil or #value.names~=10 then return nil end
  for k in pairs(value) do if k~="version" and k~="names" then return nil end end
  local names,seen={},{}
  for k in pairs(value.names) do if type(k)~="number" or k~=math.floor(k) or k<1 or k>10 then return nil end end
  for i=1,10 do local name=readable(value.names[i]);if type(name)~="string" or name=="" or #name>96 or name:find("[%z\1-\31\127]") or seen[name] then return nil end;names[i]=name;seen[name]=true end
  return {version=1,names=names}
end
function R.Observe()
  if read(GuildControlGetNumRanks)~=10 then return nil,"The complete ten-rank table is unavailable." end
  local names={};for i=1,10 do names[i]=read(GuildControlGetRankName,i) end
  local result=R.Copy({version=1,names=names})
  if not result or read(GuildControlGetNumRanks)~=10 then return nil,"Native rank names are missing, secret or ambiguous." end
  return result
end
function R.Same(a,b)
  a,b=R.Copy(a),R.Copy(b);if not a or not b then return false end
  for i=1,10 do if a.names[i]~=b.names[i] then return false end end;return true
end
function R.Profile(profile,digest)
  if type(C)~="table" then return nil end
  for _,p in ipairs(C.profiles or {C}) do if p.profile==profile and p.digest==digest then return p end end
end
function R.Scheme(value)
  local t=R.Copy(value);if not t or type(C)~="table" then return nil end
  for _,p in ipairs(C.profiles or {C}) do
    local same=true;for i=1,10 do if t.names[i]~=p.names[i] then same=false;break end end
    if same then return p end
  end
end
-- Enrolled blank-realm Member reads require the complete approved layout.
-- The original directive has a different Member slot and remains excluded.
function R.PrimeMemberScheme(scheme)
  return scheme and R.Profile(scheme.profile,scheme.digest)==scheme and
    (scheme.profile=="olympus-steward-ten-20261115-v1" or scheme.profile=="olympus-cogm-ten-20270102-v1")
end
-- A positive Knight check identifies the final rank. The secure /gpromote
-- command can move only one place. A Member must never be put in Alt (or
-- another intervening rank) to reach Veteran. Use the game's rank picker.
function R.VeteranViaGuild(scheme,slot,target)
  if scheme and target=="Veteran" and slot and slot<=scheme.member and slot-1>scheme.veteran then
    local nextName=scheme.names and scheme.names[slot] or "an intermediate rank"
    local subject=scheme.names and scheme.names[slot+1] or "character"
    return "Open Guild > Roster, select this "..subject.." and choose Veteran directly from the rank list. Promote would assign "..nextName..". If Veteran is unavailable, ask the Guild Master."
  end
end
function R.Qualified(value)
  return R.Scheme(value)~=nil
end
function R.Encode(value)
  local t=R.Copy(value);if not t then return "unavailable" end
  local p={"olympus-native-ranks|1|10"};for i=1,10 do p[#p+1]=tostring(i-1)..":"..tostring(#t.names[i])..":"..t.names[i] end
  return table.concat(p,"|")
end
