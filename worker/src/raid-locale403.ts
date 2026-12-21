// Localize the shared directory while preserving stable IDs, entered text,
// confirmation language and English command aliases for bilingual teams.
const keys='find403 review explorer unsigned invites seatcleanup rooms myrole lockouts timers reminders itemlookup draw prefs feeds readiness history board quick advanced'.split(' ');
const names:Record<string,string>={
  de:'Befehl suchen|Anmeldungen & Anwesenheit|Kader|Fehlende Antworten|Einladen & kopieren|Plätze freigeben|Rolle & Sprachraum|Meine Raidrolle|Instanzsperren|Raid-Timer|Erinnerungen|Gegenstand suchen|Würfeln|Meine Einstellungen|Kalender & API|Einsatzbereitschaft|Verlauf & CSV|Raidübersicht|Schnell erstellen|Erweiterte Einstellungen',
  fr:'Chercher une commande|Inscriptions et présence|Effectif|Réponses manquantes|Inviter et copier|Libérer des places|Rôle et salon vocal|Mon rôle temporaire|Verrouillages|Minuteurs|Rappels|Trouver un objet|Lancer les dés|Mes préférences|Calendrier et API|Vérifier les accès|Historique et CSV|Tableau des raids|Création rapide|Options avancées',
  es:'Buscar comando|Inscripciones y asistencia|Plantilla|Sin respuesta|Invitar y copiar|Liberar plazas|Rol y canal de voz|Mi rol temporal|Bloqueos|Temporizadores|Recordatorios|Buscar objeto|Tirar dados|Mis preferencias|Calendario y API|Comprobar acceso|Historial y CSV|Panel de bandas|Creación rápida|Ajustes avanzados',
  pt:'Buscar comando|Inscrições e presença|Equipe|Sem resposta|Convidar e copiar|Liberar vagas|Cargo e canal de voz|Meu cargo temporário|Bloqueios|Temporizadores|Lembretes|Buscar item|Rolar dados|Minhas preferências|Calendário e API|Verificar acesso|Histórico e CSV|Painel de raides|Criação rápida|Configurações avançadas',
  it:'Cerca comando|Iscrizioni e presenze|Formazione|Risposte mancanti|Invita e copia|Libera posti|Ruolo e voce|Il mio ruolo|Blocco istanze|Timer|Promemoria|Cerca oggetto|Tira i dadi|Preferenze|Calendario e API|Verifica accesso|Cronologia e CSV|Bacheca|Creazione rapida|Impostazioni avanzate',
  nl:'Opdracht zoeken|Inschrijvingen en opkomst|Opstelling|Geen reactie|Uitnodigen en kopiëren|Plekken vrijgeven|Rol en spraakkanaal|Mijn tijdelijke rol|Instanties|Timers|Herinneringen|Voorwerp zoeken|Dobbelstenen|Mijn voorkeuren|Kalender en API|Toegang controleren|Geschiedenis en CSV|Raidoverzicht|Snel aanmaken|Geavanceerd',
  pl:'Znajdź polecenie|Zapisy i obecność|Skład|Brak odpowiedzi|Zaproś i kopiuj|Zwolnij miejsca|Rola i kanał głosowy|Moja rola|Blokady instancji|Minutniki|Przypomnienia|Znajdź przedmiot|Rzut kością|Preferencje|Kalendarz i API|Sprawdź dostęp|Historia i CSV|Tablica rajdów|Szybkie tworzenie|Zaawansowane',
  sv:'Sök kommando|Anmälan och närvaro|Laguppställning|Saknade svar|Bjud in och kopiera|Frigör platser|Roll och röstkanal|Min tillfälliga roll|Instanslås|Tidtagare|Påminnelser|Sök föremål|Slå tärning|Mina inställningar|Kalender och API|Kontrollera åtkomst|Historik och CSV|Raidöversikt|Skapa snabbt|Avancerat',
  tr:'Komut bul|Kayıt ve katılım|Kadro|Yanıt vermeyenler|Davet et ve kopyala|Yer aç|Rol ve ses kanalı|Geçici rolüm|Zindan kilitleri|Sayaçlar|Hatırlatmalar|Eşya ara|Zar at|Tercihlerim|Takvim ve API|Erişimi denetle|Geçmiş ve CSV|Baskın panosu|Hızlı oluştur|Gelişmiş ayarlar',
  ko:'명령어 검색|신청 및 출석|명단|미응답자|초대 및 복사|자리 비우기|역할 및 음성 채널|내 임시 역할|인스턴스 귀속|타이머|알림|아이템 검색|주사위|내 설정|일정 및 API|권한 확인|기록 및 CSV|공격대 게시판|빠른 생성|고급 설정',
  ja:'コマンド検索|参加申請と出席|名簿|未回答者|招待とコピー|枠の解放|ロールと通話|一時ロール|インスタンス制限|タイマー|リマインダー|アイテム検索|ダイス|個人設定|予定表とAPI|権限確認|履歴とCSV|レイド一覧|簡易作成|詳細設定',
  zh:'查找命令|报名和出勤|阵容|未回复|邀请和复制|释放名额|身份组和语音|我的临时身份组|副本进度|计时器|提醒|物品查询|掷骰|个人偏好|日历和 API|检查权限|历史和 CSV|团队公告板|快速创建|高级设置'
};
export function localized403(key:string,lang:string,label:string) {
  const translated=Object.hasOwn(names,lang)?names[lang]?.split('|')[keys.indexOf(key)]:undefined;
  return translated?(translated+' · '+label).slice(0,80):label;
}
