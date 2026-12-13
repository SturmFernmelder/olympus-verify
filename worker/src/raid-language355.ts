// Private RSVP and absence controls only. Labels never determine stored values.
const phrases:Record<string,string>={
 en:'Your signup preference|Request Bench. Your seat is unchanged.|Automatic seat and waitlist limits apply.|The organizer reviews your preference.|My absence|Schedule conflict|Away|Other|Prefer to keep private|Optional. Organizers see totals only.|Saved|Current category|None|Check category|Role follow-up requested|Choose Absent first',
 de:'Deine Anmeldung|Ersatz anfragen. Dein Platz bleibt gleich.|Automatische Platz- und Wartelistenregeln gelten.|Die Leitung prüft deine Auswahl.|Meine Abwesenheit|Terminkonflikt|Unterwegs|Sonstiges|Privat halten|Freiwillig. Die Leitung sieht nur Summen.|Gespeichert|Aktuelle Kategorie|Keine|Kategorie prüfen|Rückfrage für deine Rolle|Zuerst Abwesend wählen',
 es:'Tu inscripción|Solicitar reserva. Tu plaza no cambia.|Se aplican límites automáticos de plazas y espera.|El organizador revisa tu elección.|Mi ausencia|Conflicto de horario|Fuera|Otro|Prefiero no decirlo|Opcional. Solo se ven los totales.|Guardado|Categoría actual|Ninguna|Ver categoría|Consulta por tu rol|Primero elige Ausente',
 fr:'Votre inscription|Demander une place en réserve sans changer de place.|Les limites de places et de réserve s’appliquent.|La direction examine votre choix.|Mon absence|Conflit horaire|Indisponible|Autre|Garder privé|Facultatif. Seuls les totaux sont visibles.|Enregistré|Catégorie actuelle|Aucune|Voir la catégorie|Suivi lié au rôle|Choisir Absent d’abord',
 pt:'Sua inscrição|Pedir reserva sem mudar de vaga.|Limites automáticos de vagas e espera.|O organizador avalia sua escolha.|Minha ausência|Conflito de horário|Fora|Outro|Prefiro não dizer|Opcional. Somente os totais são visíveis.|Salvo|Categoria atual|Nenhuma|Ver categoria|Acompanhamento da função|Escolha Ausente primeiro',
 it:'La tua iscrizione|Chiedi la riserva senza cambiare posto.|Limiti automatici per posti e lista d’attesa.|L’organizzatore esamina la scelta.|La mia assenza|Conflitto di orario|Via|Altro|Preferisco non dirlo|Facoltativo. Sono visibili solo i totali.|Salvato|Categoria attuale|Nessuna|Vedi categoria|Richiesta per il tuo ruolo|Scegli prima Assente',
 nl:'Je aanmelding|Vraag reserve aan. Je plek verandert niet.|Er gelden automatische plaats- en wachtlijstlimieten.|De organisator bekijkt je keuze.|Mijn afwezigheid|Agenda vol|Weg|Anders|Privé houden|Optioneel. Alleen totalen zijn zichtbaar.|Opgeslagen|Huidige categorie|Geen|Bekijk categorie|Vraag voor je rol|Kies eerst Afwezig',
 pl:'Twój zapis|Zgłoś rezerwę bez zmiany miejsca.|Obowiązują automatyczne limity miejsc i rezerw.|Organizator sprawdzi wybór.|Moja nieobecność|Konflikt terminów|Wyjazd|Inne|Wolę nie mówić|Opcjonalne. Widać tylko sumy.|Zapisano|Bieżąca kategoria|Brak|Sprawdź kategorię|Pytanie dla twojej roli|Najpierw wybierz Nieobecność',
 sv:'Ditt val|Begär reservplats utan att byta plats.|Automatiska gränser för platser och kö gäller.|Arrangören granskar ditt val.|Min frånvaro|Tidskrock|Bortrest|Annat|Vill inte ange|Frivilligt. Endast summor visas.|Sparat|Aktuell kategori|Ingen|Visa kategori|Fråga för din roll|Välj först Frånvarande',
 tr:'Katılım tercihin|Yedek iste. Koltuğun değişmez.|Otomatik yer ve sıra sınırları geçerli.|Organizatör tercihini inceler.|Yokluğum|Zaman çakışması|Dışarıdayım|Diğer|Gizli kalsın|İsteğe bağlı. Sadece toplamlar görünür.|Kaydedildi|Geçerli kategori|Yok|Kategoriyi gör|Rolün için soru|Önce Katılmıyor seç',
 ko:'참가 선택|현재 자리를 유지하고 대기를 요청합니다.|자동 좌석 및 대기 제한이 적용됩니다.|주최자가 선택을 검토합니다.|내 불참|일정 중복|부재|기타|비공개|선택 사항이며 합계만 보입니다.|저장됨|현재 분류|없음|분류 보기|역할별 질문|먼저 불참을 선택하세요',
 ja:'参加希望|現在の席を変えずに補欠を希望します。|自動配席と待機枠の上限が適用されます。|主催者が希望を確認します。|欠席理由|予定の重複|外出|その他|非公開にする|任意です。主催者には合計のみ表示されます。|保存しました|現在の分類|なし|分類を確認|ロール別の質問|先に欠席を選択してください',
 zh:'报名意向|申请替补，不改变当前席位。|自动席位和候补限制适用。|组织者将审核你的选择。|我的缺席|时间冲突|外出|其他|保密|自愿填写，组织者只能看到统计。|已保存|当前类别|无|查看类别|身份组跟进|请先选择缺席'
};
export function raidWords355(lang:string){
 const v=(phrases[lang]??phrases.en!).split('|');
 return {preference:v[0]!,bench:v[1]!,seat:v[2]!,review:v[3]!,absence:v[4]!,reasons:v.slice(5,9),
   optional:v[9]!,saved:v[10]!,current:v[11]!,none:v[12]!,check:v[13]!,ask:v[14]!,first:v[15]!};
}
