export type LanguageCode = 'az' | 'tr' | 'en' | 'ru' | 'de';

export const LANGUAGES: { code: LanguageCode; label: string; native: string }[] = [
  { code: 'az', label: 'Azərbaycan', native: 'Azərbaycanca' },
  { code: 'tr', label: 'Türkçe', native: 'Türkçe' },
  { code: 'en', label: 'English', native: 'English' },
  { code: 'ru', label: 'Русский', native: 'Русский' },
  { code: 'de', label: 'Deutsch', native: 'Deutsch' },
];

export interface Translations {
  appTitle: string;
  bestScore: string;
  score: string;
  teamScore: string;
  combo: string;
  colorLabel: string;
  singlePlayer: string;
  continueGame: string;
  multiplayer: string;
  settings: string;
  menuHint: string;
  backToMenu: string;
  soundToggleMute: string;
  soundToggleUnmute: string;
  restart: string;
  noMovesLeft: string;
  gameOver: string;
  clearedLines: string;
  playAgain: string;
  restartForAll: string;
  waitingForHost: string;
  ranking: string;
  finishedTag: string;
  // Settings
  blockThemeTitle: string;
  blockThemeDesc: string;
  colorShiftTitle: string;
  colorShiftDesc: string;
  soundTitle: string;
  soundDesc: string;
  languageTitle: string;
  languageDesc: string;
  playerNameLabel: string;
  playerNamePlaceholder: string;
  themes: {
    ceramic: { name: string; desc: string };
    glass: { name: string; desc: string };
    minimal: { name: string; desc: string };
    arcade: { name: string; desc: string };
  };
  stages: string[];
  // Multiplayer + Private Rooms + Turn-based
  roomsTitle: string;
  serverConnected: string;
  serverConnecting: string;
  createRoomBtn: string;
  createRoomDesc: string;
  searchRoomsBtn: string;
  searchRoomsDesc: string;
  roomNameLabel: string;
  roomNamePlaceholder: string;
  openRoomBtn: string;
  searchInputPlaceholder: string;
  refresh: string;
  noRoomsFound: string;
  join: string;
  joined: string;
  full: string;
  leaveRoom: string;
  activeRoomLabel: string;
  playersCount: string;
  roomCode: string;
  back: string;
  cleanBoardBonus: string;
  linesClearedPopup: string;
  publicRoom: string;
  privateRoom: string;
  privateRoomPasscodeLabel: string;
  privateRoomPasscodePlaceholder: string;
  enterPasscodeTitle: string;
  enterPasscodeDesc: string;
  confirmJoin: string;
  cancel: string;
  privateTag: string;
  errPasscodeTooShort: string;
  errInvalidPasscode: string;
  errRoomNotFound: string;
  errRoomFull: string;
  yourTurn: string;
  playerTurnSuffix: string;
  waitingFriend: string;
  waitYourTurnHint: string;
  yourBlockLabel: string;
  autoPlacedPopup: string;
  // More Games Hub
  moreGames: string;
  moreGamesSubtitle: string;
  playNow: string;
  // Chess
  chessTitle: string;
  chessDesc: string;
  chessVsBot: string;
  chessLocal2P: string;
  chessWhiteTurn: string;
  chessBlackTurn: string;
  chessCheck: string;
  chessCheckmate: string;
  chessStalemate: string;
  chessDraw: string;
  chessWhiteWins: string;
  chessBlackWins: string;
  chessDiffEasy: string;
  chessDiffMedium: string;
  chessDiffHard: string;
  chessUndo: string;
  chessPromoteTitle: string;
  chessThinking: string;
  chessYouWhite: string;
  // Memory Cards
  memoryTitle: string;
  memoryDesc: string;
  memoryLevelLabel: string;
  memoryPairs: string;
  memoryMoves: string;
  memoryPeekHint: string;
  memoryLevelComplete: string;
  memoryNextLevel: string;
  memoryReplayLevel: string;
  memoryDifficultyHarder: string;
  // Multi-game Room Creation & Online Chess
  selectRoomGameLabel: string;
  chessYouBlack: string;
  chessOpponentWaiting: string;
  // Color Match Game
  colorMatchTitle: string;
  colorMatchDesc: string;
  colorMatchMinTarget: string;
  colorMatchTargetPrefix: string;
  colorMatchTargetRange: string;
  colorMatchRound: string;
  colorMatchMemorize: string;
  colorMatchPickPrompt: string;
  colorMatchYourColor: string;
  colorMatchConfirm: string;
  colorMatchLocked: string;
  colorMatchTargetWas: string;
  colorMatchAccuracy: string;
  colorMatchPassed: string;
  colorMatchFailed: string;
  colorMatchNextRound: string;
  colorMatchWinner: string;
  colorMatchTie: string;
  colorMatchMatchDone: string;
  colorMatchPickingStatus: string;
  // 2048 Game
  game2048Title: string;
  game2048Desc: string;
  game2048SwipeHint: string;
  game2048WinTitle: string;
  game2048KeepPlaying: string;
  // Restart confirmation & Chess inspect position
  restartConfirmTitle: string;
  restartConfirmDesc: string;
  confirmYes: string;
  confirmNo: string;
  chessInspectPosition: string;
  chessBackToResult: string;
  // Tic-Tac-Toe
  tttTitle: string;
  tttDesc: string;
  tttXWins: string;
  tttOWins: string;
  tttTurnX: string;
  tttTurnO: string;
  // Connect Four
  c4Title: string;
  c4Desc: string;
  c4Red: string;
  c4Gold: string;
  c4RedWins: string;
  c4GoldWins: string;
  // Checkers / Dama
  checkersTitle: string;
  checkersDesc: string;
  checkersWhite: string;
  checkersBlack: string;
  checkersWhiteWins: string;
  checkersBlackWins: string;
  checkersMultiJump: string;
  // Minesweeper
  minesTitle: string;
  minesDesc: string;
  minesDigMode: string;
  minesFlagMode: string;
  minesLeft: string;
  minesWin: string;
  minesBoom: string;
  minesRaceCleared: string;
  // Math Blitz
  mathTitle: string;
  mathDesc: string;
  mathStreak: string;
  mathBest: string;
  mathRoundLabel: string;
  mathCorrect: string;
  mathWrong: string;
  // Shared online labels
  raceTimeLeft: string;
  maxTileLabel: string;
  youWon: string;
  youLost: string;
}

const DICTIONARY: Record<LanguageCode, Translations> = {
  az: {
    appTitle: 'Blok Blast',
    bestScore: 'Rekord',
    score: 'Xal',
    teamScore: 'Ümumi xal',
    combo: 'Kombo',
    colorLabel: 'Rəng',
    singlePlayer: 'Tək Oyun',
    continueGame: 'Davam et',
    multiplayer: 'Çoxoyunçulu',
    settings: 'Ayarlar',
    menuHint: 'Blokları 8×8 lövhəyə yerləşdirin · Sıra və sütunları doldurun',
    backToMenu: 'Ana menyu',
    soundToggleMute: 'Səsi bağla',
    soundToggleUnmute: 'Səsi aç',
    restart: 'Yenidən başla',
    noMovesLeft: 'Hərəkət qalmadı',
    gameOver: 'Oyun Bitdi',
    clearedLines: 'Silinən xətt',
    playAgain: 'Yenidən oyna',
    restartForAll: 'Hamı üçün yenidən',
    waitingForHost: 'Otaq sahibinin yeni raund başlatmasını gözləyin...',
    ranking: 'Sıralama',
    finishedTag: 'Bitdi',
    blockThemeTitle: 'Blok Teması',
    blockThemeDesc: 'Blokların görünüşünü və material üslubunu seçin',
    colorShiftTitle: 'Sıfırlananda rəng dəyişimi',
    colorShiftDesc:
      'Əvvəl bütün bloklar ağ olur, sıfırlandıqca arxa fon və bloklar rəng dəyişir',
    soundTitle: 'Səs effektləri',
    soundDesc: 'Yerləşdirmə və partlayış səsləri',
    languageTitle: 'Dil seçimi',
    languageDesc: 'Tətbiqin interfeys dilini seçin',
    playerNameLabel: 'Oyunçu adınız',
    playerNamePlaceholder: 'Adınızı yazın (məs: player738786389)',
    themes: {
      ceramic: { name: 'Keramika', desc: 'Həcmli kənarlı hamar daşlar' },
      glass: { name: 'Kristal Şüşə', desc: 'Parlaq üst işıqlı şəffaf effekt' },
      minimal: { name: 'Minimalist', desc: 'Zərif çərçivəli düz bloklar' },
      arcade: { name: 'Klassik Arkada', desc: 'Kəskin künclü retro bloklar' },
    },
    stages: ['Saf Ağ', 'Göy Buz', 'Zümrüd', 'Kəhrəba', 'Mərcan', 'Bənövşə', 'Okean'],
    roomsTitle: 'Çoxoyunçulu',
    serverConnected: 'Serverə qoşuludur · Ortaq lövhədə növbəli oyun',
    serverConnecting: 'Serverə qoşulur...',
    createRoomBtn: 'Otaq yarat',
    createRoomDesc: 'Öz otağınızı açın, dostlarınız siyahıdan qoşulsun',
    searchRoomsBtn: 'Otaq ara',
    searchRoomsDesc: 'Açıq otaqları axtarın və dərhal oyuna qoşulun',
    roomNameLabel: 'Otaq adı',
    roomNamePlaceholder: 'Məs: Oyun Otağı',
    openRoomBtn: 'Otağı aç və başla',
    searchInputPlaceholder: 'Otaq və ya oyunçu adına görə axtar...',
    refresh: 'Yenilə',
    noRoomsFound:
      'Hazırda açıq otaq tapılmadı. "Otaq yarat" bölməsindən yeni otaq aça bilərsiniz.',
    join: 'Qoşul',
    joined: 'Qoşulmusunuz',
    full: 'Doludur',
    leaveRoom: 'Otaqdan çıx',
    activeRoomLabel: 'Hazırkı otaq',
    playersCount: 'oyunçu',
    roomCode: 'Kod',
    back: 'Geri',
    cleanBoardBonus: 'Təmiz Lövhə!',
    linesClearedPopup: 'Xətt!',
    publicRoom: 'Açıq otaq',
    privateRoom: 'Özəl (Kodla)',
    privateRoomPasscodeLabel: 'Otaq giriş kodu',
    privateRoomPasscodePlaceholder: 'Öz kodunuzu təyin edin (məs: 2026)',
    enterPasscodeTitle: 'Özəl otaq kodu',
    enterPasscodeDesc: 'Qoşulmaq üçün otaq sahibinin təyin etdiyi kodu yazın',
    confirmJoin: 'Daxil ol',
    cancel: 'Ləğv et',
    privateTag: 'Kodlu',
    errPasscodeTooShort: 'Özəl otaq kodu ən azı 2 simvol olmalıdır.',
    errInvalidPasscode: 'Daxil etdiyiniz otaq kodu yanlışdır.',
    errRoomNotFound: 'Otaq tapılmadı.',
    errRoomFull: 'Otaq artıq doludur.',
    yourTurn: 'Sizin növbəniz!',
    playerTurnSuffix: 'oynayır...',
    waitingFriend: 'Dost qoşulması gözlənilir...',
    waitYourTurnHint: 'Sıradakı blokunuz · Növbənizi gözləyin',
    yourBlockLabel: 'Bloku lövhəyə yerləşdirin',
    autoPlacedPopup: 'Vaxt bitdi · Avto',
    moreGames: 'More Games',
    moreGamesSubtitle: 'İnternetsiz də oynana bilən əlavə oyunlar',
    playNow: 'Oyna',
    chessTitle: 'Şahmat',
    chessDesc: 'Ağıllı rəqibə qarşı və ya dostunuzla tək cihazda klassik şahmat',
    chessVsBot: 'Bota qarşı',
    chessLocal2P: '2 Oyunçu',
    chessWhiteTurn: 'Ağların növbəsi',
    chessBlackTurn: 'Qaraların növbəsi',
    chessCheck: 'Şah!',
    chessCheckmate: 'Şah və Mat!',
    chessStalemate: 'Pat (Heç-heçə)',
    chessDraw: 'Heç-heçə',
    chessWhiteWins: 'Ağlar qalib gəldi',
    chessBlackWins: 'Qaralar qalib gəldi',
    chessDiffEasy: 'Asan',
    chessDiffMedium: 'Orta',
    chessDiffHard: 'Çətin',
    chessUndo: 'Geri al',
    chessPromoteTitle: 'Piyada çevrilməsi',
    chessThinking: 'Düşünür...',
    chessYouWhite: 'Siz Ağlarla oynayırsınız',
    memoryTitle: 'Yaddaş Kartları',
    memoryDesc: 'Arxası dönük kartları açın və bütün cütləri taparaq bölümləri keçin',
    memoryLevelLabel: 'Bölüm',
    memoryPairs: 'Cütlər',
    memoryMoves: 'Gediş',
    memoryPeekHint: 'Kartları yadda saxlayın...',
    memoryLevelComplete: 'Bölüm Tamamlandı!',
    memoryNextLevel: 'Növbəti Bölüm',
    memoryReplayLevel: 'Yenidən oyna',
    memoryDifficultyHarder: 'Kart sayı artır · Daha az yaddaş vaxtı',
    selectRoomGameLabel: 'Otaq oyununu seçin',
    chessYouBlack: 'Siz Qaralarla oynayırsınız',
    chessOpponentWaiting: 'Rəqibin otağa qoşulması gözlənilir...',
    colorMatchTitle: 'Rəng Yaddaşı',
    colorMatchDesc: '3 saniyə göstərilən rəngi yadda saxlayın və hər tur təyin olunan hədəf faizi keçin',
    colorMatchMinTarget: 'Hədəf: 65%+',
    colorMatchTargetPrefix: 'Hədəf',
    colorMatchTargetRange: 'Hədəf: 20%–85%',
    colorMatchRound: 'Raund',
    colorMatchMemorize: 'Bu rəngi yadda saxlayın',
    colorMatchPickPrompt: 'Gördüyünüz rəngi paletdən düzəldin',
    colorMatchYourColor: 'Sizin rənginiz',
    colorMatchConfirm: 'Təsdiqlə',
    colorMatchLocked: 'Təsdiqləndi',
    colorMatchTargetWas: 'Hədəf rəng',
    colorMatchAccuracy: 'Oxşarlıq',
    colorMatchPassed: 'Keçdiniz! {n}%+ uyğunluq',
    colorMatchFailed: '{n}%-dən az uyğunluq oldu',
    colorMatchNextRound: 'Növbəti Raund',
    colorMatchWinner: 'Raund qalibi',
    colorMatchTie: 'Bərabərlik',
    colorMatchMatchDone: 'Oyun Bitdi!',
    colorMatchPickingStatus: 'Seçir...',
    game2048Title: '2048 Birləşdir',
    game2048Desc: 'Eyni rəqəmli daşları sürüşdürüb birləşdirin və 2048-ə çatın',
    game2048SwipeHint: 'Sürüşdürün və ya oxlarla oynayın',
    game2048WinTitle: 'Əla! 2048 daşına çatdınız',
    game2048KeepPlaying: 'Davam et',
    restartConfirmTitle: 'Əminsiniz?',
    restartConfirmDesc: 'Cari oyun sıfırlanacaq və yenidən başlayacaq.',
    confirmYes: 'Bəli, yenilə',
    confirmNo: 'Xeyr',
    chessInspectPosition: 'Pozisiyanı izlə',
    chessBackToResult: 'Nəticəyə qayıt',
    tttTitle: 'X-O (Tic-Tac-Toe)',
    tttDesc: 'Ağıllı bota qarşı və ya dostunuzla sürətli 3×3 X-O dueli',
    tttXWins: 'X qalib gəldi!',
    tttOWins: 'O qalib gəldi!',
    tttTurnX: 'X növbəsi',
    tttTurnO: 'O növbəsi',
    c4Title: '4-ü Sırala',
    c4Desc: 'Daşları sütunlara buraxın və 4 eyni rəngi düz xətdə birləşdirin',
    c4Red: 'Qırmızı',
    c4Gold: 'Sarı',
    c4RedWins: 'Qırmızı qalib gəldi!',
    c4GoldWins: 'Sarı qalib gəldi!',
    checkersTitle: 'Dama',
    checkersDesc: 'Diaqonal daşlarla rəqib daşları vurun və şah daşa çevrilin',
    checkersWhite: 'Ağ daşlar',
    checkersBlack: 'Tünd daşlar',
    checkersWhiteWins: 'Ağ daşlar qazandı!',
    checkersBlackWins: 'Tünd daşlar qazandı!',
    checkersMultiJump: 'Ardıcıl vuruş davam edir!',
    minesTitle: 'Mina Axtaran',
    minesDesc: '8×8 sahədə minalardan yayının və təhlükəsiz xanaları açın',
    minesDigMode: 'Qaz',
    minesFlagMode: 'Bayraq',
    minesLeft: 'Mina',
    minesWin: 'Sahə Təmizləndi!',
    minesBoom: 'Minaya Düşdünüz!',
    minesRaceCleared: 'Açıldı',
    mathTitle: 'Sürətli Hesab',
    mathDesc: 'Vaxt bitmədən riyazi misalları sürətlə həll edin və seriya yığın',
    mathStreak: 'Seriya',
    mathBest: 'Rekord',
    mathRoundLabel: 'Sual',
    mathCorrect: 'Düzgün!',
    mathWrong: 'Yanlış',
    raceTimeLeft: 'Vaxt',
    maxTileLabel: 'Ən böyük',
    youWon: 'Qalib gəldiniz!',
    youLost: 'Uduzdunuz',
  },
  tr: {
    appTitle: 'Blok Blast',
    bestScore: 'Rekor',
    score: 'Skor',
    teamScore: 'Toplam skor',
    combo: 'Kombo',
    colorLabel: 'Renk',
    singlePlayer: 'Tek Oyunculu',
    continueGame: 'Devam Et',
    multiplayer: 'Çok Oyunculu',
    settings: 'Ayarlar',
    menuHint: 'Blokları 8×8 tahtaya yerleştir · Satır ve sütunları doldur',
    backToMenu: 'Ana menü',
    soundToggleMute: 'Sesi kapat',
    soundToggleUnmute: 'Sesi aç',
    restart: 'Yeniden başlat',
    noMovesLeft: 'Hamle kalmadı',
    gameOver: 'Oyun Bitti',
    clearedLines: 'Silinen satır',
    playAgain: 'Tekrar oyna',
    restartForAll: 'Herkes için yenile',
    waitingForHost: 'Oda sahibinin yeni turu başlatması bekleniyor...',
    ranking: 'Sıralama',
    finishedTag: 'Bitti',
    blockThemeTitle: 'Blok Teması',
    blockThemeDesc: 'Blokların görünümünü ve dokusunu seçin',
    colorShiftTitle: 'Temizlendikçe renk değişimi',
    colorShiftDesc:
      'Başta tüm bloklar beyaz olur, temizlendikçe arka plan ve bloklar renk değiştirir',
    soundTitle: 'Ses efektleri',
    soundDesc: 'Yerleştirme ve patlama sesleri',
    languageTitle: 'Dil seçimi',
    languageDesc: 'Uygulama dilini seçin',
    playerNameLabel: 'Oyuncu adınız',
    playerNamePlaceholder: 'Adınızı yazın (örn: player738786389)',
    themes: {
      ceramic: { name: 'Seramik', desc: 'Kabartmalı pürüzsüz taşlar' },
      glass: { name: 'Kristal Cam', desc: 'Parlak üst ışıklı şeffaf efekt' },
      minimal: { name: 'Minimalist', desc: 'İnce çerçeveli sade bloklar' },
      arcade: { name: 'Klasik Arcade', desc: 'Keskin köşeli retro bloklar' },
    },
    stages: ['Saf Beyaz', 'Buz Mavisi', 'Zümrüt', 'Kehribar', 'Mercan', 'Menekşe', 'Okyanus'],
    roomsTitle: 'Çok Oyunculu',
    serverConnected: 'Sunucuya bağlı · Ortak tahtada sırayla oyna',
    serverConnecting: 'Sunucuya bağlanılıyor...',
    createRoomBtn: 'Oda oluştur',
    createRoomDesc: 'Kendi odanı aç, arkadaşların listeden katılsın',
    searchRoomsBtn: 'Oda ara',
    searchRoomsDesc: 'Açık odaları tara ve hemen oyuna katıl',
    roomNameLabel: 'Oda adı',
    roomNamePlaceholder: 'Örn: Oyun Odası',
    openRoomBtn: 'Odayı aç ve başla',
    searchInputPlaceholder: 'Oda veya oyuncu adına göre ara...',
    refresh: 'Yenile',
    noRoomsFound:
      'Şu an açık oda bulunamadı. "Oda oluştur" ile yeni bir oda açabilirsin.',
    join: 'Katıl',
    joined: 'Katıldın',
    full: 'Dolu',
    leaveRoom: 'Odadan çık',
    activeRoomLabel: 'Mevcut oda',
    playersCount: 'oyuncu',
    roomCode: 'Kod',
    back: 'Geri',
    cleanBoardBonus: 'Tertemiz Tahta!',
    linesClearedPopup: 'Satır!',
    publicRoom: 'Açık oda',
    privateRoom: 'Özel (Şifreli)',
    privateRoomPasscodeLabel: 'Oda giriş kodu',
    privateRoomPasscodePlaceholder: 'Kendi kodunu belirle (örn: 2026)',
    enterPasscodeTitle: 'Özel oda kodu',
    enterPasscodeDesc: 'Katılmak için oda sahibinin belirlediği kodu girin',
    confirmJoin: 'Giriş yap',
    cancel: 'İptal',
    privateTag: 'Kodlu',
    errPasscodeTooShort: 'Özel oda kodu en az 2 karakter olmalıdır.',
    errInvalidPasscode: 'Girdiğiniz oda kodu hatalı.',
    errRoomNotFound: 'Oda bulunamadı.',
    errRoomFull: 'Oda şu anda dolu.',
    yourTurn: 'Sıra sende!',
    playerTurnSuffix: 'oynuyor...',
    waitingFriend: 'Arkadaş katılması bekleniyor...',
    waitYourTurnHint: 'Sıradaki bloğun · Sıranı bekle',
    yourBlockLabel: 'Bloğu tahtaya yerleştir',
    autoPlacedPopup: 'Süre doldu · Oto',
    moreGames: 'More Games',
    moreGamesSubtitle: 'Çevrimdışı da oynanabilen mini oyunlar',
    playNow: 'Oyna',
    chessTitle: 'Satranç',
    chessDesc: 'Akıllı bota karşı veya arkadaşınla aynı ekranda klasik satranç',
    chessVsBot: 'Bota Karşı',
    chessLocal2P: '2 Oyuncu',
    chessWhiteTurn: 'Beyazın sırası',
    chessBlackTurn: 'Siyahın sırası',
    chessCheck: 'Şah!',
    chessCheckmate: 'Şah Mat!',
    chessStalemate: 'Pat (Berabere)',
    chessDraw: 'Berabere',
    chessWhiteWins: 'Beyazlar kazandı',
    chessBlackWins: 'Siyahlar kazandı',
    chessDiffEasy: 'Kolay',
    chessDiffMedium: 'Orta',
    chessDiffHard: 'Zor',
    chessUndo: 'Geri al',
    chessPromoteTitle: 'Piyon terfisi',
    chessThinking: 'Düşünüyor...',
    chessYouWhite: 'Beyaz taşlarla oynuyorsun',
    memoryTitle: 'Hafıza Kartları',
    memoryDesc: 'Kapalı kartları çevir ve eşlerini bularak bölümleri geç',
    memoryLevelLabel: 'Bölüm',
    memoryPairs: 'Eşler',
    memoryMoves: 'Hamle',
    memoryPeekHint: 'Kartları aklında tut...',
    memoryLevelComplete: 'Bölüm Tamamlandı!',
    memoryNextLevel: 'Sonraki Bölüm',
    memoryReplayLevel: 'Tekrar oyna',
    memoryDifficultyHarder: 'Daha fazla kart · Daha kısa önizleme',
    selectRoomGameLabel: 'Oda oyununu seçin',
    chessYouBlack: 'Siyah taşlarla oynuyorsun',
    chessOpponentWaiting: 'Rakibin odaya katılması bekleniyor...',
    colorMatchTitle: 'Renk Hafızası',
    colorMatchDesc: '3 saniye gösterilen rengi aklında tut ve her tur belirlenen rastgele hedefi geç',
    colorMatchMinTarget: 'Hedef: %65+',
    colorMatchTargetPrefix: 'Hedef',
    colorMatchTargetRange: 'Hedef: %20–%85',
    colorMatchRound: 'Tur',
    colorMatchMemorize: 'Bu rengi aklında tut',
    colorMatchPickPrompt: 'Gördüğün rengi paletten oluştur',
    colorMatchYourColor: 'Senin rengin',
    colorMatchConfirm: 'Onayla',
    colorMatchLocked: 'Onaylandı',
    colorMatchTargetWas: 'Hedef renk',
    colorMatchAccuracy: 'Benzerlik',
    colorMatchPassed: 'Geçtin! %{n}+ uyum',
    colorMatchFailed: '%{n} altında kaldı',
    colorMatchNextRound: 'Sonraki Tur',
    colorMatchWinner: 'Tur kazananı',
    colorMatchTie: 'Berabere',
    colorMatchMatchDone: 'Maç Bitti!',
    colorMatchPickingStatus: 'Seçiyor...',
    game2048Title: '2048 Birleştir',
    game2048Desc: 'Aynı sayılı taşları kaydırıp birleştirin ve 2048 hedefine ulaşın',
    game2048SwipeHint: 'Kaydırarak veya tuşlarla oyna',
    game2048WinTitle: 'Harika! 2048 taşına ulaştın',
    game2048KeepPlaying: 'Devam Et',
    restartConfirmTitle: 'Emin misin?',
    restartConfirmDesc: 'Mevcut oyun sıfırlanacak ve baştan başlayacak.',
    confirmYes: 'Evet, yenile',
    confirmNo: 'Hayır',
    chessInspectPosition: 'Pozisyonu izle',
    chessBackToResult: 'Sonuca dön',
    tttTitle: 'X-O (Tic-Tac-Toe)',
    tttDesc: 'Akıllı bota karşı veya arkadaşınla hızlı 3×3 X-O düellosu',
    tttXWins: 'X kazandı!',
    tttOWins: 'O kazandı!',
    tttTurnX: 'X sırası',
    tttTurnO: 'O sırası',
    c4Title: '4’ü Sırala',
    c4Desc: 'Pulları sütunlara bırak ve 4 aynı rengi yan yana veya çapraz diz',
    c4Red: 'Kırmızı',
    c4Gold: 'Sarı',
    c4RedWins: 'Kırmızı kazandı!',
    c4GoldWins: 'Sarı kazandı!',
    checkersTitle: 'Dama',
    checkersDesc: 'Çapraz taşlarla rakip taşları topla ve şah taşa yüksel',
    checkersWhite: 'Beyazlar',
    checkersBlack: 'Koyular',
    checkersWhiteWins: 'Beyazlar kazandı!',
    checkersBlackWins: 'Koyular kazandı!',
    checkersMultiJump: 'Çoklu yeme devam ediyor!',
    minesTitle: 'Mayın Tarlası',
    minesDesc: '8×8 alanda mayınlardan kaçınarak tüm güvenli kareleri aç',
    minesDigMode: 'Kaz',
    minesFlagMode: 'Bayrak',
    minesLeft: 'Mayın',
    minesWin: 'Alan Temizlendi!',
    minesBoom: 'Mayına Bastın!',
    minesRaceCleared: 'Açılan',
    mathTitle: 'Hızlı Matematik',
    mathDesc: 'Süre bitmeden soruları hızla çöz ve seri bonusu topla',
    mathStreak: 'Seri',
    mathBest: 'Rekor',
    mathRoundLabel: 'Soru',
    mathCorrect: 'Doğru!',
    mathWrong: 'Yanlış',
    raceTimeLeft: 'Süre',
    maxTileLabel: 'En büyük',
    youWon: 'Kazandın!',
    youLost: 'Kaybettin',
  },
  en: {
    appTitle: 'Block Blast',
    bestScore: 'Best',
    score: 'Score',
    teamScore: 'Team Score',
    combo: 'Combo',
    colorLabel: 'Theme',
    singlePlayer: 'Single Player',
    continueGame: 'Continue',
    multiplayer: 'Multiplayer',
    settings: 'Settings',
    menuHint: 'Place blocks on the 8×8 board · Clear full rows and columns',
    backToMenu: 'Main Menu',
    soundToggleMute: 'Mute sound',
    soundToggleUnmute: 'Unmute sound',
    restart: 'Restart',
    noMovesLeft: 'No moves left',
    gameOver: 'Game Over',
    clearedLines: 'Lines cleared',
    playAgain: 'Play Again',
    restartForAll: 'Restart for All',
    waitingForHost: 'Waiting for host to start the next round...',
    ranking: 'Standings',
    finishedTag: 'Done',
    blockThemeTitle: 'Block Style',
    blockThemeDesc: 'Choose the tactile look and material of the blocks',
    colorShiftTitle: 'Color shift on clear',
    colorShiftDesc:
      'All blocks start pure white, then background and blocks shift color on clears',
    soundTitle: 'Sound effects',
    soundDesc: 'Placement and line-clear audio feedback',
    languageTitle: 'Language',
    languageDesc: 'Choose interface language',
    playerNameLabel: 'Player name',
    playerNamePlaceholder: 'Enter your name (e.g. player738786389)',
    themes: {
      ceramic: { name: 'Ceramic', desc: 'Smooth beveled matte tiles' },
      glass: { name: 'Crystal Glass', desc: 'Glossy highlight translucent look' },
      minimal: { name: 'Minimal', desc: 'Clean framed flat blocks' },
      arcade: { name: 'Retro Arcade', desc: 'Sharp-cornered classic bevels' },
    },
    stages: ['Pure White', 'Sky Ice', 'Emerald', 'Amber', 'Coral', 'Violet', 'Ocean'],
    roomsTitle: 'Multiplayer',
    serverConnected: 'Connected · Turn-based play on one shared board',
    serverConnecting: 'Connecting to server...',
    createRoomBtn: 'Create Room',
    createRoomDesc: 'Host a room so friends can spot and join it',
    searchRoomsBtn: 'Find Room',
    searchRoomsDesc: 'Browse active rooms and jump straight into a match',
    roomNameLabel: 'Room name',
    roomNamePlaceholder: 'e.g. Game Room',
    openRoomBtn: 'Open Room & Play',
    searchInputPlaceholder: 'Search by room or host name...',
    refresh: 'Refresh',
    noRoomsFound:
      'No active rooms found right now. Create a room to invite friends.',
    join: 'Join',
    joined: 'Joined',
    full: 'Full',
    leaveRoom: 'Leave room',
    activeRoomLabel: 'Current room',
    playersCount: 'players',
    roomCode: 'Code',
    back: 'Back',
    cleanBoardBonus: 'Board Clear!',
    linesClearedPopup: 'Lines!',
    publicRoom: 'Public',
    privateRoom: 'Private (Code)',
    privateRoomPasscodeLabel: 'Room passcode',
    privateRoomPasscodePlaceholder: 'Set your own code (e.g. 2026)',
    enterPasscodeTitle: 'Private room passcode',
    enterPasscodeDesc: 'Enter the code set by the room creator to join',
    confirmJoin: 'Enter Room',
    cancel: 'Cancel',
    privateTag: 'Private',
    errPasscodeTooShort: 'Passcode must be at least 2 characters.',
    errInvalidPasscode: 'Incorrect room passcode.',
    errRoomNotFound: 'Room not found.',
    errRoomFull: 'Room is full.',
    yourTurn: 'Your turn!',
    playerTurnSuffix: 'is playing...',
    waitingFriend: 'Waiting for a friend to join...',
    waitYourTurnHint: 'Your next block · Wait for your turn',
    yourBlockLabel: 'Place your block on the board',
    autoPlacedPopup: 'Time up · Auto',
    moreGames: 'More Games',
    moreGamesSubtitle: 'Extra games playable anytime, even offline',
    playNow: 'Play',
    chessTitle: 'Chess',
    chessDesc: 'Classic 8×8 chess against an AI opponent or local 2-player',
    chessVsBot: 'vs AI',
    chessLocal2P: '2 Players',
    chessWhiteTurn: 'White to move',
    chessBlackTurn: 'Black to move',
    chessCheck: 'Check!',
    chessCheckmate: 'Checkmate!',
    chessStalemate: 'Stalemate',
    chessDraw: 'Draw',
    chessWhiteWins: 'White wins',
    chessBlackWins: 'Black wins',
    chessDiffEasy: 'Easy',
    chessDiffMedium: 'Medium',
    chessDiffHard: 'Hard',
    chessUndo: 'Undo',
    chessPromoteTitle: 'Promote Pawn',
    chessThinking: 'Thinking...',
    chessYouWhite: 'You play White',
    memoryTitle: 'Memory Cards',
    memoryDesc: 'Flip face-down cards to match every pair across harder levels',
    memoryLevelLabel: 'Level',
    memoryPairs: 'Pairs',
    memoryMoves: 'Moves',
    memoryPeekHint: 'Memorize the cards...',
    memoryLevelComplete: 'Level Complete!',
    memoryNextLevel: 'Next Level',
    memoryReplayLevel: 'Replay',
    memoryDifficultyHarder: 'More cards · Shorter peek time',
    selectRoomGameLabel: 'Choose room game',
    chessYouBlack: 'You play Black',
    chessOpponentWaiting: 'Waiting for opponent to join...',
    colorMatchTitle: 'Color Memory',
    colorMatchDesc: 'Memorize the shown color in 3s and hit each round’s random target match',
    colorMatchMinTarget: 'Target: 65%+',
    colorMatchTargetPrefix: 'Target',
    colorMatchTargetRange: 'Target: 20%–85%',
    colorMatchRound: 'Round',
    colorMatchMemorize: 'Memorize this color',
    colorMatchPickPrompt: 'Recreate the color from the palette',
    colorMatchYourColor: 'Your color',
    colorMatchConfirm: 'Lock In Color',
    colorMatchLocked: 'Locked In',
    colorMatchTargetWas: 'Target color',
    colorMatchAccuracy: 'Match',
    colorMatchPassed: 'Passed! {n}%+ match',
    colorMatchFailed: 'Under {n}% match',
    colorMatchNextRound: 'Next Round',
    colorMatchWinner: 'Round winner',
    colorMatchTie: 'Tie round',
    colorMatchMatchDone: 'Match Complete!',
    colorMatchPickingStatus: 'Picking...',
    game2048Title: '2048 Merge',
    game2048Desc: 'Swipe matching number tiles together to build up to 2048',
    game2048SwipeHint: 'Swipe board or use arrow buttons',
    game2048WinTitle: 'Nice! You built the 2048 tile',
    game2048KeepPlaying: 'Keep Playing',
    restartConfirmTitle: 'Are you sure?',
    restartConfirmDesc: 'Current progress will reset and start a fresh match.',
    confirmYes: 'Yes, restart',
    confirmNo: 'Cancel',
    chessInspectPosition: 'Inspect Board',
    chessBackToResult: 'Show Result',
    tttTitle: 'Tic-Tac-Toe',
    tttDesc: 'Quick 3×3 X-O duel against an unbeatable bot or local friend',
    tttXWins: 'X Wins!',
    tttOWins: 'O Wins!',
    tttTurnX: 'X to move',
    tttTurnO: 'O to move',
    c4Title: 'Connect Four',
    c4Desc: 'Drop discs into columns and align 4 matching colors in any line',
    c4Red: 'Red',
    c4Gold: 'Gold',
    c4RedWins: 'Red Wins!',
    c4GoldWins: 'Gold Wins!',
    checkersTitle: 'Checkers',
    checkersDesc: 'Capture diagonally, chain jumps, and crown Kings across the 8×8 board',
    checkersWhite: 'White',
    checkersBlack: 'Dark',
    checkersWhiteWins: 'White Wins!',
    checkersBlackWins: 'Dark Wins!',
    checkersMultiJump: 'Multi-jump capture active!',
    minesTitle: 'Minesweeper',
    minesDesc: 'Uncover every safe tile on the 8×8 minefield without hitting bombs',
    minesDigMode: 'Dig',
    minesFlagMode: 'Flag',
    minesLeft: 'Mines',
    minesWin: 'Field Cleared!',
    minesBoom: 'Boom! Hit a Mine',
    minesRaceCleared: 'Cleared',
    mathTitle: 'Math Blitz',
    mathDesc: 'Solve rapid arithmetic challenges before time runs out for streak points',
    mathStreak: 'Streak',
    mathBest: 'Best',
    mathRoundLabel: 'Question',
    mathCorrect: 'Correct!',
    mathWrong: 'Wrong',
    raceTimeLeft: 'Time',
    maxTileLabel: 'Top tile',
    youWon: 'You Won!',
    youLost: 'You Lost',
  },
  ru: {
    appTitle: 'Блок Бласт',
    bestScore: 'Рекорд',
    score: 'Счёт',
    teamScore: 'Общий счёт',
    combo: 'Комбо',
    colorLabel: 'Цвет',
    singlePlayer: 'Одиночная игра',
    continueGame: 'Продолжить',
    multiplayer: 'Мультиплеер',
    settings: 'Настройки',
    menuHint: 'Ставьте блоки на поле 8×8 · Заполняйте ряды и столбцы',
    backToMenu: 'Главное меню',
    soundToggleMute: 'Выключить звук',
    soundToggleUnmute: 'Включить звук',
    restart: 'Начать заново',
    noMovesLeft: 'Ходов больше нет',
    gameOver: 'Игра окончена',
    clearedLines: 'Убрано линий',
    playAgain: 'Играть снова',
    restartForAll: 'Заново для всех',
    waitingForHost: 'Ожидайте перезапуска раунда от организатора...',
    ranking: 'Рейтинг',
    finishedTag: 'Финиш',
    blockThemeTitle: 'Тема блоков',
    blockThemeDesc: 'Выберите материал и стиль отображения блоков',
    colorShiftTitle: 'Смена цвета при очистке',
    colorShiftDesc:
      'Сначала все блоки белые, затем при очистке фон и блоки меняют цвет',
    soundTitle: 'Звуковые эффекты',
    soundDesc: 'Звуки установки и очистки линий',
    languageTitle: 'Язык',
    languageDesc: 'Выберите язык интерфейса',
    playerNameLabel: 'Имя игрока',
    playerNamePlaceholder: 'Введите имя (напр. player738786389)',
    themes: {
      ceramic: { name: 'Керамика', desc: 'Объёмные матовые плитки' },
      glass: { name: 'Кристалл', desc: 'Глянцевый прозрачный эффект' },
      minimal: { name: 'Минимал', desc: 'Плоские блоки с тонкой рамкой' },
      arcade: { name: 'Аркада', desc: 'Классические угловатые блоки' },
    },
    stages: ['Белый', 'Небесный', 'Изумруд', 'Янтарь', 'Коралл', 'Фиолет', 'Океан'],
    roomsTitle: 'Мультиплеер',
    serverConnected: 'Подключено · Пошаговая игра на одном поле',
    serverConnecting: 'Подключение к серверу...',
    createRoomBtn: 'Создать комнату',
    createRoomDesc: 'Откройте комнату, чтобы друзья нашли её в списке',
    searchRoomsBtn: 'Поиск комнат',
    searchRoomsDesc: 'Найдите открытую комнату и присоединитесь к игре',
    roomNameLabel: 'Название комнаты',
    roomNamePlaceholder: 'Напр: Игровая комната',
    openRoomBtn: 'Открыть и играть',
    searchInputPlaceholder: 'Поиск по названию комнаты или игрока...',
    refresh: 'Обновить',
    noRoomsFound:
      'Открытых комнат пока нет. Создайте новую комнату первым.',
    join: 'Войти',
    joined: 'Вы внутри',
    full: 'Мест нет',
    leaveRoom: 'Выйти из комнаты',
    activeRoomLabel: 'Текущая комната',
    playersCount: 'игр.',
    roomCode: 'Код',
    back: 'Назад',
    cleanBoardBonus: 'Чистое поле!',
    linesClearedPopup: 'Линии!',
    publicRoom: 'Открытая',
    privateRoom: 'Приватная (Код)',
    privateRoomPasscodeLabel: 'Код доступа к комнате',
    privateRoomPasscodePlaceholder: 'Задайте свой код (напр. 2026)',
    enterPasscodeTitle: 'Код приватной комнаты',
    enterPasscodeDesc: 'Введите код, заданный создателем комнаты',
    confirmJoin: 'Войти',
    cancel: 'Отмена',
    privateTag: 'Код',
    errPasscodeTooShort: 'Код должен содержать минимум 2 символа.',
    errInvalidPasscode: 'Неверный код комнаты.',
    errRoomNotFound: 'Комната не найдена.',
    errRoomFull: 'Комната уже заполнена.',
    yourTurn: 'Ваш ход!',
    playerTurnSuffix: 'ходит...',
    waitingFriend: 'Ожидание подключения друга...',
    waitYourTurnHint: 'Ваш следующий блок · Ждите своей очереди',
    yourBlockLabel: 'Поставьте блок на поле',
    autoPlacedPopup: 'Время вышло · Авто',
    moreGames: 'More Games',
    moreGamesSubtitle: 'Дополнительные игры, доступные даже без сети',
    playNow: 'Играть',
    chessTitle: 'Шахматы',
    chessDesc: 'Классические шахматы против бота или вдвоём на одном экране',
    chessVsBot: 'Против ИИ',
    chessLocal2P: '2 игрока',
    chessWhiteTurn: 'Ход белых',
    chessBlackTurn: 'Ход чёрных',
    chessCheck: 'Шах!',
    chessCheckmate: 'Мат!',
    chessStalemate: 'Пат (Ничья)',
    chessDraw: 'Ничья',
    chessWhiteWins: 'Победа белых',
    chessBlackWins: 'Победа чёрных',
    chessDiffEasy: 'Легко',
    chessDiffMedium: 'Средне',
    chessDiffHard: 'Сложно',
    chessUndo: 'Отмена',
    chessPromoteTitle: 'Превращение пешки',
    chessThinking: 'Думает...',
    chessYouWhite: 'Вы играете белыми',
    memoryTitle: 'Карты памяти',
    memoryDesc: 'Открывайте перевёрнутые карты и находите пары на каждом уровне',
    memoryLevelLabel: 'Уровень',
    memoryPairs: 'Пары',
    memoryMoves: 'Ходы',
    memoryPeekHint: 'Запоминайте карты...',
    memoryLevelComplete: 'Уровень пройден!',
    memoryNextLevel: 'Следующий уровень',
    memoryReplayLevel: 'Повторить',
    memoryDifficultyHarder: 'Больше карт · Короче просмотр',
    selectRoomGameLabel: 'Выберите игру для комнаты',
    chessYouBlack: 'Вы играете чёрными',
    chessOpponentWaiting: 'Ожидание подключения соперника...',
    colorMatchTitle: 'Память цветов',
    colorMatchDesc: 'Запомните цвет за 3 сек и достигните случайной цели раунда на палитре',
    colorMatchMinTarget: 'Цель: 65%+',
    colorMatchTargetPrefix: 'Цель',
    colorMatchTargetRange: 'Цель: 20%–85%',
    colorMatchRound: 'Раунд',
    colorMatchMemorize: 'Запомните этот цвет',
    colorMatchPickPrompt: 'Подберите цвет на палитре',
    colorMatchYourColor: 'Ваш цвет',
    colorMatchConfirm: 'Подтвердить',
    colorMatchLocked: 'Готово',
    colorMatchTargetWas: 'Загаданный цвет',
    colorMatchAccuracy: 'Совпадение',
    colorMatchPassed: 'Пройдено! {n}%+',
    colorMatchFailed: 'Меньше {n}%',
    colorMatchNextRound: 'Следующий раунд',
    colorMatchWinner: 'Победитель раунда',
    colorMatchTie: 'Ничья',
    colorMatchMatchDone: 'Матч завершён!',
    colorMatchPickingStatus: 'Выбирает...',
    game2048Title: '2048 Слияние',
    game2048Desc: 'Соединяйте плитки с одинаковыми числами и соберите 2048',
    game2048SwipeHint: 'Свайпайте по полю или используйте стрелки',
    game2048WinTitle: 'Отлично! Плитка 2048 собрана',
    game2048KeepPlaying: 'Продолжить',
    restartConfirmTitle: 'Вы уверены?',
    restartConfirmDesc: 'Текущая партия будет сброшена и начнётся заново.',
    confirmYes: 'Да, заново',
    confirmNo: 'Отмена',
    chessInspectPosition: 'Смотреть доску',
    chessBackToResult: 'К результату',
    tttTitle: 'Крестики-нолики',
    tttDesc: 'Быстрая партия 3×3 против умного бота или вдвоём',
    tttXWins: 'Победа X!',
    tttOWins: 'Победа O!',
    tttTurnX: 'Ход X',
    tttTurnO: 'Ход O',
    c4Title: '4 в ряд',
    c4Desc: 'Бросайте фишки в столбцы и соберите линию из 4 цветов',
    c4Red: 'Красные',
    c4Gold: 'Жёлтые',
    c4RedWins: 'Красные победили!',
    c4GoldWins: 'Жёлтые победили!',
    checkersTitle: 'Шашки',
    checkersDesc: 'Рубите шашки соперника по диагонали и проводите дамки',
    checkersWhite: 'Белые',
    checkersBlack: 'Тёмные',
    checkersWhiteWins: 'Белые победили!',
    checkersBlackWins: 'Тёмные победили!',
    checkersMultiJump: 'Серия взятий продолжается!',
    minesTitle: 'Сапёр',
    minesDesc: 'Откройте все безопасные клетки 8×8, избегая скрытых мин',
    minesDigMode: 'Открыть',
    minesFlagMode: 'Флаг',
    minesLeft: 'Мины',
    minesWin: 'Поле чисто!',
    minesBoom: 'Взрыв! Мина',
    minesRaceCleared: 'Открыто',
    mathTitle: 'Быстрый счёт',
    mathDesc: 'Решайте примеры на скорость до окончания таймера и копите серию',
    mathStreak: 'Серия',
    mathBest: 'Рекорд',
    mathRoundLabel: 'Вопрос',
    mathCorrect: 'Верно!',
    mathWrong: 'Ошибка',
    raceTimeLeft: 'Время',
    maxTileLabel: 'Макс.',
    youWon: 'Победа!',
    youLost: 'Поражение',
  },
  de: {
    appTitle: 'Block Blast',
    bestScore: 'Rekord',
    score: 'Punkte',
    teamScore: 'Gesamt',
    combo: 'Kombo',
    colorLabel: 'Farbe',
    singlePlayer: 'Einzelspieler',
    continueGame: 'Fortsetzen',
    multiplayer: 'Mehrspieler',
    settings: 'Einstellungen',
    menuHint: 'Setze Blöcke ins 8×8-Feld · Lösche volle Reihen und Spalten',
    backToMenu: 'Hauptmenü',
    soundToggleMute: 'Ton aus',
    soundToggleUnmute: 'Ton an',
    restart: 'Neu starten',
    noMovesLeft: 'Keine Züge mehr',
    gameOver: 'Spiel vorbei',
    clearedLines: 'Gelöschte Linien',
    playAgain: 'Nochmal spielen',
    restartForAll: 'Für alle neu starten',
    waitingForHost: 'Warte auf Neustart durch den Gastgeber...',
    ranking: 'Rangliste',
    finishedTag: 'Fertig',
    blockThemeTitle: 'Block-Stil',
    blockThemeDesc: 'Wähle das Material und Aussehen der Blöcke',
    colorShiftTitle: 'Farbwechsel beim Löschen',
    colorShiftDesc:
      'Zu Beginn sind alle Blöcke weiß, beim Löschen wechseln Hintergrund und Blöcke die Farbe',
    soundTitle: 'Soundeffekte',
    soundDesc: 'Töne beim Platzieren und Löschen',
    languageTitle: 'Sprache',
    languageDesc: 'Sprache der Oberfläche wählen',
    playerNameLabel: 'Spielername',
    playerNamePlaceholder: 'Name eingeben (z. B. player738786389)',
    themes: {
      ceramic: { name: 'Keramik', desc: 'Glatte Steine mit Fase' },
      glass: { name: 'Kristallglas', desc: 'Glänzender transparenter Effekt' },
      minimal: { name: 'Minimal', desc: 'Klare flache Blöcke mit Rahmen' },
      arcade: { name: 'Retro-Arcade', desc: 'Klassische scharfe Kanten' },
    },
    stages: ['Reinweiß', 'Eisblau', 'Smaragd', 'Bernstein', 'Koralle', 'Violett', 'Ozean'],
    roomsTitle: 'Mehrspieler',
    serverConnected: 'Verbunden · Rundenbasiert auf einem gemeinsamen Feld',
    serverConnecting: 'Verbindung wird hergestellt...',
    createRoomBtn: 'Raum erstellen',
    createRoomDesc: 'Öffne einen Raum, damit Freunde beitreten können',
    searchRoomsBtn: 'Raum suchen',
    searchRoomsDesc: 'Aktive Räume durchsuchen und direkt mitspielen',
    roomNameLabel: 'Raumname',
    roomNamePlaceholder: 'z. B. Spielraum',
    openRoomBtn: 'Raum öffnen & spielen',
    searchInputPlaceholder: 'Nach Raum- oder Spielernamen suchen...',
    refresh: 'Aktualisieren',
    noRoomsFound:
      'Derzeit keine offenen Räume gefunden. Erstelle einfach einen neuen Raum.',
    join: 'Beitreten',
    joined: 'Beigetreten',
    full: 'Voll',
    leaveRoom: 'Raum verlassen',
    activeRoomLabel: 'Aktueller Raum',
    playersCount: 'Spieler',
    roomCode: 'Code',
    back: 'Zurück',
    cleanBoardBonus: 'Feld geleert!',
    linesClearedPopup: 'Linien!',
    publicRoom: 'Öffentlich',
    privateRoom: 'Privat (Code)',
    privateRoomPasscodeLabel: 'Raum-Code',
    privateRoomPasscodePlaceholder: 'Eigenen Code festlegen (z. B. 2026)',
    enterPasscodeTitle: 'Privater Raum-Code',
    enterPasscodeDesc: 'Gib den Code des Gastgebers ein, um beizutreten',
    confirmJoin: 'Betreten',
    cancel: 'Abbrechen',
    privateTag: 'Privat',
    errPasscodeTooShort: 'Der Code muss mindestens 2 Zeichen lang sein.',
    errInvalidPasscode: 'Falscher Raum-Code.',
    errRoomNotFound: 'Raum nicht gefunden.',
    errRoomFull: 'Der Raum ist voll.',
    yourTurn: 'Du bist dran!',
    playerTurnSuffix: 'ist am Zug...',
    waitingFriend: 'Warte auf Mitspieler...',
    waitYourTurnHint: 'Dein nächster Block · Warte auf deinen Zug',
    yourBlockLabel: 'Platziere deinen Block auf dem Feld',
    autoPlacedPopup: 'Zeit um · Auto',
    moreGames: 'More Games',
    moreGamesSubtitle: 'Zusätzliche Spiele, auch offline spielbar',
    playNow: 'Spielen',
    chessTitle: 'Schach',
    chessDesc: 'Klassisches 8×8-Schach gegen KI oder lokal zu zweit',
    chessVsBot: 'Gegen KI',
    chessLocal2P: '2 Spieler',
    chessWhiteTurn: 'Weiß am Zug',
    chessBlackTurn: 'Schwarz am Zug',
    chessCheck: 'Schach!',
    chessCheckmate: 'Schachmatt!',
    chessStalemate: 'Patt (Remis)',
    chessDraw: 'Unentschieden',
    chessWhiteWins: 'Weiß gewinnt',
    chessBlackWins: 'Schwarz gewinnt',
    chessDiffEasy: 'Leicht',
    chessDiffMedium: 'Mittel',
    chessDiffHard: 'Schwer',
    chessUndo: 'Zurück',
    chessPromoteTitle: 'Bauernumwandlung',
    chessThinking: 'Denkt nach...',
    chessYouWhite: 'Du spielst Weiß',
    memoryTitle: 'Memory-Karten',
    memoryDesc: 'Decke verdeckte Karten auf und finde alle Paare pro Level',
    memoryLevelLabel: 'Level',
    memoryPairs: 'Paare',
    memoryMoves: 'Züge',
    memoryPeekHint: 'Karten merken...',
    memoryLevelComplete: 'Level geschafft!',
    memoryNextLevel: 'Nächstes Level',
    memoryReplayLevel: 'Wiederholen',
    memoryDifficultyHarder: 'Mehr Karten · Kürzere Vorschau',
    selectRoomGameLabel: 'Spiel für den Raum wählen',
    chessYouBlack: 'Du spielst Schwarz',
    chessOpponentWaiting: 'Warte auf Beitritt des Gegners...',
    colorMatchTitle: 'Farbgedächtnis',
    colorMatchDesc: 'Merke dir die Farbe 3s lang und erreiche das zufällige Rundenziel',
    colorMatchMinTarget: 'Ziel: 65%+',
    colorMatchTargetPrefix: 'Ziel',
    colorMatchTargetRange: 'Ziel: 20%–85%',
    colorMatchRound: 'Runde',
    colorMatchMemorize: 'Merke dir diese Farbe',
    colorMatchPickPrompt: 'Mische die Farbe aus der Palette',
    colorMatchYourColor: 'Deine Farbe',
    colorMatchConfirm: 'Bestätigen',
    colorMatchLocked: 'Bereit',
    colorMatchTargetWas: 'Zielfarbe',
    colorMatchAccuracy: 'Treffer',
    colorMatchPassed: 'Geschafft! {n}%+',
    colorMatchFailed: 'Unter {n}%',
    colorMatchNextRound: 'Nächste Runde',
    colorMatchWinner: 'Rundensieger',
    colorMatchTie: 'Unentschieden',
    colorMatchMatchDone: 'Match beendet!',
    colorMatchPickingStatus: 'Wählt...',
    game2048Title: '2048 Merge',
    game2048Desc: 'Schiebe gleiche Zahlenkacheln zusammen bis zur 2048',
    game2048SwipeHint: 'Wischen oder Pfeiltasten nutzen',
    game2048WinTitle: 'Stark! Du hast 2048 erreicht',
    game2048KeepPlaying: 'Weiterspielen',
    restartConfirmTitle: 'Bist du sicher?',
    restartConfirmDesc: 'Das aktuelle Spiel wird zurückgesetzt und neu gestartet.',
    confirmYes: 'Ja, neu starten',
    confirmNo: 'Abbrechen',
    chessInspectPosition: 'Stellung ansehen',
    chessBackToResult: 'Ergebnis zeigen',
    tttTitle: 'Tic-Tac-Toe',
    tttDesc: 'Schnelles 3×3-Duell gegen KI oder lokal zu zweit',
    tttXWins: 'X gewinnt!',
    tttOWins: 'O gewinnt!',
    tttTurnX: 'X am Zug',
    tttTurnO: 'O am Zug',
    c4Title: 'Vier Gewinnt',
    c4Desc: 'Lass Scheiben fallen und bilde eine 4er-Reihe gleicher Farbe',
    c4Red: 'Rot',
    c4Gold: 'Gold',
    c4RedWins: 'Rot gewinnt!',
    c4GoldWins: 'Gold gewinnt!',
    checkersTitle: 'Dame',
    checkersDesc: 'Schlage diagonal, nutze Mehrfachsprünge und kröne Damen',
    checkersWhite: 'Weiß',
    checkersBlack: 'Dunkel',
    checkersWhiteWins: 'Weiß gewinnt!',
    checkersBlackWins: 'Dunkel gewinnt!',
    checkersMultiJump: 'Mehrfachsprung aktiv!',
    minesTitle: 'Minesweeper',
    minesDesc: 'Decke alle sicheren Felder auf dem 8×8-Minenfeld auf',
    minesDigMode: 'Graben',
    minesFlagMode: 'Flagge',
    minesLeft: 'Minen',
    minesWin: 'Feld geräumt!',
    minesBoom: 'Bumm! Mine getroffen',
    minesRaceCleared: 'Gelöst',
    mathTitle: 'Kopfrechnen',
    mathDesc: 'Löse Aufgaben blitzschnell gegen die Zeit für Serienpunkte',
    mathStreak: 'Serie',
    mathBest: 'Rekord',
    mathRoundLabel: 'Frage',
    mathCorrect: 'Richtig!',
    mathWrong: 'Falsch',
    raceTimeLeft: 'Zeit',
    maxTileLabel: 'Max.',
    youWon: 'Gewonnen!',
    youLost: 'Verloren',
  },
};

export function getTranslations(lang: LanguageCode): Translations {
  return DICTIONARY[lang] ?? DICTIONARY.az;
}
