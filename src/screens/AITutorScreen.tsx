import { useState } from 'react';
import {
  Bot,
  CheckCircle2,
  FileText,
  Headphones,
  KeyRound,
  MessageSquare,
  Mic,
  Play,
  Send,
  Snail,
  Sparkles,
  Square,
  Wand2,
  XCircle,
} from 'lucide-react';
import type { CEFRLevel, ExerciseItem } from '../types/content';
import type { UserProgressState, UserSettings } from '../types/progress';
import type { HoerenTask, LesenTask } from '../types/skills';
import {
  generateDynamicHoeren,
  generateDynamicLesen,
  generatePersonalisedDrills,
  runFixSentence,
  runSpeakingReport,
  runSpeakingTurn,
  runTutorChat,
  type AICredentials,
} from '../ai';
import {
  appendDrillPackToCache,
  appendHoerenToCache,
  appendLesenToCache,
  loadAICache,
  type AICacheState,
} from '../ai/aiCache';
import type {
  AIExercisePack,
  SentenceFixResult,
  SpeakingReportResult,
  TutorChatReply,
} from '../ai/schemas';
import { AIDisclaimerBar } from '../components/AIDisclaimerBar';
import { AudioButton } from '../components/AudioButton';
import { listenGermanSpeech } from '../services/stt';
import { speakDialogueSequence, speakGerman, stopSpeaking } from '../services/tts';
import { t } from '../i18n/labels';

interface AITutorScreenProps {
  settings: UserSettings;
  aiCredentials: AICredentials;
  progress: UserProgressState;
  onOpenSettings: () => void;
  onRecordDrillResult: (item: ExerciseItem, userAnswer: string, correct: boolean, focusWordDe?: string) => void;
  onRecordSkillXP: (skill: 'hoeren' | 'lesen' | 'sprechen', xpDelta: number, minutesDelta: number) => void;
}

interface RoleplayScene {
  id: string;
  category: 'daily' | 'exam';
  titleDe: string;
  titleBn: string;
  titleEn: string;
  contextDe: string;
  openingDe: string;
  openingBn: string;
  openingEn: string;
}

const ROLEPLAY_SCENES: RoleplayScene[] = [
  {
    id: 'rp-auslaenderbehoerde',
    category: 'daily',
    titleDe: 'Ausländerbehörde',
    titleBn: 'বিদেশি নাগরিক দপ্তর (ভিসা/কার্ড নবায়ন)',
    titleEn: 'Foreigners Office (Residence Permit)',
    contextDe: 'Termin zur Verlängerung des Aufenthaltstitels am Schalter.',
    openingDe: 'Guten Tag! Sie haben heute einen Termin zur Verlängerung Ihres Aufenthaltstitels. Welche Unterlagen haben Sie mitgebracht?',
    openingBn: 'শুভ দিন! আজ আপনার রেসিডেন্স পারমিট নবায়নের অ্যাপয়েন্টমেন্ট। সাথে কী কী কাগজপত্র এনেছেন?',
    openingEn: 'Good day! You have an appointment to extend your permit. Which documents did you bring?',
  },
  {
    id: 'rp-arzt',
    category: 'daily',
    titleDe: 'Beim Arzt / Hausarztpraxis',
    titleBn: 'ডাক্তারের চেম্বারে (অসুস্থতার বর্ণনা)',
    titleEn: 'At the Doctor (Symptoms)',
    contextDe: 'Patient beschreibt Fieber, Halsschmerzen und bittet um eine Krankschreibung.',
    openingDe: 'Hallo, kommen Sie herein! Was fehlt Ihnen denn seit wann genau?',
    openingBn: 'হ্যালো, ভেতরে আসুন! ঠিক কবে থেকে আপনার কী সমস্যা হচ্ছে?',
    openingEn: 'Hello, come on in! What has been troubling you and since when?',
  },
  {
    id: 'rp-wohnung',
    category: 'daily',
    titleDe: 'Wohnungsbesichtigung',
    titleBn: 'নতুন বাসা দেখা ও বাড়িওয়ালার সাথে কথা',
    titleEn: 'Apartment Viewing',
    contextDe: 'Mietinteressent besichtigt eine Wohnung und fragt nach Nebenkosten, Kaution und Einzug.',
    openingDe: 'Willkommen in der Wohnung! Schauen Sie sich gern um. Haben Sie Fragen zur Miete oder zur Lage?',
    openingBn: 'বাসায় স্বাগতম! ঘুরে দেখুন। ভাড়া বা এলাকা সম্পর্কে আপনার কোনো প্রশ্ন আছে কি?',
    openingEn: 'Welcome to the apartment! Feel free to look around. Any questions about the rent or area?',
  },
  {
    id: 'rp-job',
    category: 'daily',
    titleDe: 'Vorstellungsgespräch',
    titleBn: 'চাকরির ইন্টারভিউ (অভিজ্ঞতা ও কাজের সময়)',
    titleEn: 'Job Interview',
    contextDe: 'Kurzes Bewerbungsgespräch über Berufserfahrung, Stärken und Arbeitszeiten.',
    openingDe: 'Schön, dass Sie da sind! Erzählen Sie mir bitte kurz: Warum interessieren Sie sich für diese Stelle?',
    openingBn: 'আপনি আসায় খুব ভালো লাগল! সংক্ষেপে বলুন: এই পদটির প্রতি আপনার আগ্রহ কেন?',
    openingEn: 'Nice to have you here! Briefly tell me: why are you interested in this position?',
  },
  {
    id: 'rp-supermarkt',
    category: 'daily',
    titleDe: 'Supermarkt & Reklamation',
    titleBn: 'সুপারমার্কেট ও পণ্য পরিবর্তন',
    titleEn: 'Supermarket & Exchange',
    contextDe: 'Kunde sucht Zutaten oder tauscht einen defekten Artikel mit Kassenbon um.',
    openingDe: 'Guten Tag! Kann ich Ihnen beim Suchen helfen oder möchten Sie an der Kasse etwas umtauschen?',
    openingBn: 'শুভ দিন! কিছু খুঁজতে সাহায্য করব নাকি কিছু বদলাতে চান?',
    openingEn: 'Good day! Can I help you find something or exchange an item?',
  },
  {
    id: 'rp-bahnhof',
    category: 'daily',
    titleDe: 'Bahnhof & Reisezentrum',
    titleBn: 'রেলস্টেশন (ট্রেন দেরি ও নতুন সংযোগ)',
    titleEn: 'Train Station Info Desk',
    contextDe: 'Reisender hat wegen Verspätung den Anschlusszug verpasst.',
    openingDe: 'Guten Tag am Reisezentrum! Wohin möchten Sie fahren und wobei kann ich helfen?',
    openingBn: 'ট্রাভেল সেন্টারে স্বাগতম! আপনি কোথায় যেতে চান এবং কীভাবে সাহায্য করতে পারি?',
    openingEn: 'Good day at the travel center! Where are you traveling and how can I help?',
  },
  {
    id: 'rp-exam-intro',
    category: 'exam',
    titleDe: 'Prüfung: Sich vorstellen',
    titleBn: 'পরীক্ষার ফরম্যাট: নিজের পরিচয়',
    titleEn: 'Exam Format: Introduce Yourself',
    contextDe: 'Goethe/DTZ Sprechen Teil 1: Name, Herkunft, Wohnort, Arbeit/Kurse, Hobbys.',
    openingDe: 'Willkommen zur mündlichen Prüfung! Möchten Sie sich bitte am Anfang kurz vorstellen?',
    openingBn: 'মৌখিক পরীক্ষায় স্বাগতম! শুরুতে অনুগ্রহ করে সংক্ষেপে নিজের পরিচয় দেবেন কি?',
    openingEn: 'Welcome to the oral exam! Would you please introduce yourself briefly at the start?',
  },
  {
    id: 'rp-exam-request',
    category: 'exam',
    titleDe: 'Prüfung: Eine Bitte äußern',
    titleBn: 'পরীক্ষার ফরম্যাট: ভদ্র অনুরোধ',
    titleEn: 'Exam Format: Make a Request',
    contextDe: 'Prüfungsteil: höflich um Hilfe, Auskunft oder einen Termin bitten.',
    openingDe: 'Ich bin heute Ihre Gesprächspartnerin. Sie haben eine Bitte an mich – womit kann ich Ihnen helfen?',
    openingBn: 'আজ আমি আপনার আলাপের সঙ্গী। আপনার একটি অনুরোধ আছে — আমি কীভাবে সাহায্য করতে পারি?',
    openingEn: 'I am your partner today. You have a request for me – how can I help?',
  },
  {
    id: 'rp-exam-plan',
    category: 'exam',
    titleDe: 'Prüfung: Gemeinsam etwas planen',
    titleBn: 'পরীক্ষার ফরম্যাট: একসাথে পরিকল্পনা',
    titleEn: 'Exam Format: Plan Together',
    contextDe: 'Teil 1/3: Gemeinsam einen Ausflug oder eine Feier am Wochenende planen (Wann, Wo, Essen, Kosten).',
    openingDe: 'Wir sollen zusammen ein Treffen für unseren Kurs am Wochenende organisieren. Welcher Tag passt dir gut?',
    openingBn: 'আমাদের কোর্সের জন্য সপ্তাহান্তে একটি আড্ডা ঠিক করতে হবে। কোন দিন তোমার সুবিধা হয়?',
    openingEn: 'We need to organize a weekend meetup for our course. Which day suits you best?',
  },
  {
    id: 'rp-exam-present',
    category: 'exam',
    titleDe: 'Prüfung: Thema kurz präsentieren',
    titleBn: 'পরীক্ষার ফরম্যাট: সংক্ষিপ্ত উপস্থাপনা ও প্রশ্নোত্তর',
    titleEn: 'Exam Format: Short Presentation',
    contextDe: 'Goethe B1 Teil 2/3: Kurzer Vortrag über Alltag in Deutschland vs. Bangladesch und Rückfragen.',
    openingDe: 'Welches Thema haben Sie heute für Ihre kleine Präsentation gewählt? Starten Sie gern mit Ihrer Erfahrung!',
    openingBn: 'আজকের সংক্ষিপ্ত প্রেজেন্টেশনের জন্য কোন বিষয়টি বেছে নিয়েছেন? আপনার অভিজ্ঞতা দিয়ে শুরু করুন!',
    openingEn: 'Which topic did you choose for your short presentation today? Feel free to start with your experience!',
  },
  {
    id: 'rp-restaurant-job',
    category: 'daily',
    titleDe: 'Im Restaurant – Schichtwechsel',
    titleBn: 'রেস্টুরেন্টে কাজ (শিফট ও সহকর্মী)',
    titleEn: 'Restaurant Job (Shifts)',
    contextDe: 'Du sprichst mit deiner Schichtleiterin über den Dienstplan und tauschst eine Schicht.',
    openingDe: 'Hallo! Nächste Woche fehlen uns Leute in der Spätschicht. Kannst du am Donnerstag einspringen?',
    openingBn: 'হ্যালো! পরের সপ্তাহে সন্ধ্যার শিফটে লোক কম। বৃহস্পতিবার কি এসে কাজ করতে পারবে?',
    openingEn: 'Hi! Next week we are short of people on the late shift. Can you cover on Thursday?',
  },
  {
    id: 'rp-bank',
    category: 'daily',
    titleDe: 'Bei der Bank',
    titleBn: 'ব্যাংকে (অ্যাকাউন্ট খোলা)',
    titleEn: 'At the Bank',
    contextDe: 'Du möchtest ein Konto eröffnen und fragst nach Gebühren und Bankkarte.',
    openingDe: 'Guten Tag! Wie kann ich Ihnen helfen? Möchten Sie ein Girokonto eröffnen?',
    openingBn: 'শুভ দিন! কীভাবে সাহায্য করতে পারি? আপনি কি একটা চলতি অ্যাকাউন্ট খুলতে চান?',
    openingEn: 'Good day! How can I help? Would you like to open a current account?',
  },
  {
    id: 'rp-post',
    category: 'daily',
    titleDe: 'Auf der Post',
    titleBn: 'ডাকঘরে (পার্সেল পাঠানো)',
    titleEn: 'At the Post Office',
    contextDe: 'Du schickst ein Paket nach Bangladesch und fragst nach Preis und Dauer.',
    openingDe: 'Hallo! Was möchten Sie verschicken, einen Brief oder ein Paket?',
    openingBn: 'হ্যালো! আপনি কী পাঠাতে চান, চিঠি না পার্সেল?',
    openingEn: 'Hello! What would you like to send, a letter or a parcel?',
  },
  {
    id: 'rp-handyvertrag',
    category: 'daily',
    titleDe: 'Handyvertrag abschließen',
    titleBn: 'মোবাইল প্যাকেজ নেওয়া',
    titleEn: 'Phone Contract',
    contextDe: 'Du lässt dich im Handyshop zu Tarifen mit Datenvolumen beraten.',
    openingDe: 'Willkommen! Suchen Sie einen neuen Tarif oder haben Sie ein Problem mit Ihrem Vertrag?',
    openingBn: 'স্বাগতম! আপনি কি নতুন প্যাকেজ খুঁজছেন, নাকি চুক্তিতে কোনো সমস্যা আছে?',
    openingEn: 'Welcome! Are you looking for a new plan or do you have a problem with your contract?',
  },
  {
    id: 'rp-bewerbung',
    category: 'daily',
    titleDe: 'Vorstellungsgespräch',
    titleBn: 'চাকরির ইন্টারভিউ',
    titleEn: 'Job Interview',
    contextDe: 'Du stellst dich für eine Teilzeitstelle vor und sprichst über Erfahrung und Zeiten.',
    openingDe: 'Guten Tag, schön, dass Sie da sind. Erzählen Sie bitte kurz etwas über sich.',
    openingBn: 'শুভ দিন, আপনি এসেছেন ভালো লাগল। দয়া করে নিজের সম্পর্কে একটু বলুন।',
    openingEn: 'Good day, nice that you came. Please tell me briefly about yourself.',
  },
  {
    id: 'rp-reklamation',
    category: 'daily',
    titleDe: 'Reklamation im Geschäft',
    titleBn: 'দোকানে অভিযোগ (পণ্য ফেরত)',
    titleEn: 'Complaint in a Shop',
    contextDe: 'Du gibst ein kaputtes Gerät zurück und möchtest Geld zurück oder Ersatz.',
    openingDe: 'Guten Tag! Was kann ich für Sie tun? Haben Sie ein Problem mit Ihrem Einkauf?',
    openingBn: 'শুভ দিন! কী করতে পারি? কেনা জিনিসে কি কোনো সমস্যা হয়েছে?',
    openingEn: 'Good day! What can I do for you? Is there a problem with your purchase?',
  },
  {
    id: 'rp-fahrkarte',
    category: 'daily',
    titleDe: 'Am Fahrkartenschalter',
    titleBn: 'টিকিট কাউন্টারে',
    titleEn: 'At the Ticket Counter',
    contextDe: 'Du kaufst eine Fahrkarte, fragst nach Gleis, Umsteigen und Verspätung.',
    openingDe: 'Hallo! Wohin möchten Sie fahren?',
    openingBn: 'হ্যালো! আপনি কোথায় যেতে চান?',
    openingEn: 'Hello! Where would you like to travel?',
  },
  {
    id: 'rp-uni-sekretariat',
    category: 'daily',
    titleDe: 'Im Studierendensekretariat',
    titleBn: 'বিশ্ববিদ্যালয়ের সেক্রেটারিয়েটে',
    titleEn: 'University Office',
    contextDe: 'Du fragst nach Immatrikulation, Fristen und dem Studentenausweis.',
    openingDe: 'Guten Morgen! Wie kann ich Ihnen helfen?',
    openingBn: 'সুপ্রভাত! কীভাবে সাহায্য করতে পারি?',
    openingEn: 'Good morning! How can I help you?',
  },
  {
    id: 'rp-nachbarn',
    category: 'daily',
    titleDe: 'Lärm und Nachbarn',
    titleBn: 'প্রতিবেশীর সাথে শব্দ নিয়ে কথা',
    titleEn: 'Noise and Neighbours',
    contextDe: 'Du sprichst höflich mit dem Nachbarn über laute Musik am Abend.',
    openingDe: 'Hallo! Ach, Sie sind es. Gibt es ein Problem?',
    openingBn: 'হ্যালো! ও, আপনি। কোনো সমস্যা আছে কি?',
    openingEn: 'Hello! Oh, it is you. Is there a problem?',
  },
  {
    id: 'rp-jobcenter',
    category: 'daily',
    titleDe: 'Beim Jobcenter / Arbeitsagentur',
    titleBn: 'জবসেন্টারে (কাজ খোঁজা)',
    titleEn: 'At the Job Centre',
    contextDe: 'Du fragst nach Hilfe bei der Jobsuche und nach nötigen Unterlagen.',
    openingDe: 'Guten Tag! Haben Sie einen Termin? Worum geht es?',
    openingBn: 'শুভ দিন! আপনার কি অ্যাপয়েন্টমেন্ট আছে? কী বিষয়ে এসেছেন?',
    openingEn: 'Good day! Do you have an appointment? What is it about?',
  },
];

export function AITutorScreen({
  settings,
  aiCredentials,
  progress,
  onOpenSettings,
  onRecordDrillResult,
  onRecordSkillXP,
}: AITutorScreenProps) {
  const lang = settings.language;
  const hasKey = Boolean(aiCredentials.apiKey.trim());
  const [activeLevel, setActiveLevel] = useState<CEFRLevel>(settings.startLevel);
  const [subTab, setSubTab] = useState<'chat' | 'speaking' | 'practice'>('chat');

  // Offline AI cache (available even without API key!)
  const [cache, setCache] = useState<AICacheState>(() => loadAICache());

  // 1. Tutor Chat + Fix Sentence
  const [chatMode, setChatMode] = useState<'free' | 'fix'>('free');
  const [chatInput, setChatInput] = useState('');
  const [chatBusy, setChatBusy] = useState(false);
  const [chatError, setChatError] = useState<string | null>(null);
  const [chatMessages, setChatMessages] = useState<
    Array<{ role: 'user' | 'assistant'; text: string; structured?: TutorChatReply }>
  >([]);
  const [sentenceToFix, setSentenceToFix] = useState('');
  const [fixResult, setFixResult] = useState<SentenceFixResult | null>(null);

  // 2. Speaking Partner Role-play
  const [selectedScene, setSelectedScene] = useState<RoleplayScene>(ROLEPLAY_SCENES[0]);
  const [rpTurns, setRpTurns] = useState<
    Array<{ speaker: 'AI' | 'Learner'; de: string; bn?: string; en?: string }>
  >([]);
  const [rpInput, setRpInput] = useState('');
  const [rpHint, setRpHint] = useState('');
  const [rpBusy, setRpBusy] = useState(false);
  const [rpListening, setRpListening] = useState(false);
  const [rpReport, setRpReport] = useState<SpeakingReportResult | null>(null);
  const [rpError, setRpError] = useState<string | null>(null);

  // 3. Personalised Drills & Dynamic Listening/Reading
  const [practiceTab, setPracticeTab] = useState<'drills' | 'hoeren' | 'lesen'>('drills');
  const [practiceBusy, setPracticeBusy] = useState(false);
  const [practiceError, setPracticeError] = useState<string | null>(null);

  const [activePack, setActivePack] = useState<AIExercisePack | null>(null);
  const [drillIdx, setDrillIdx] = useState(0);
  const [drillSelected, setDrillSelected] = useState('');
  const [drillTilesBuilt, setDrillTilesBuilt] = useState<number[]>([]);
  const [drillChecked, setDrillChecked] = useState(false);
  const [drillCorrectCount, setDrillCorrectCount] = useState(0);

  const [dynTopic, setDynTopic] = useState('Arzttermin & Apotheke');
  const [dynGenre, setDynGenre] = useState<LesenTask['genre']>('email');
  const [activeHoeren, setActiveHoeren] = useState<HoerenTask | null>(null);
  const [hoerenAns, setHoerenAns] = useState<Record<string, string>>({});
  const [hoerenChecked, setHoerenChecked] = useState(false);
  const [hoerenPlaying, setHoerenPlaying] = useState(false);

  const [activeLesen, setActiveLesen] = useState<LesenTask | null>(null);
  const [lesenAns, setLesenAns] = useState<Record<string, string>>({});
  const [lesenChecked, setLesenChecked] = useState(false);

  const recentWeakTopics = Array.from(
    new Set((progress.mockExams ?? []).flatMap((m) => m.weakTopics.map((w) => w.topicEn)))
  ).slice(0, 6);

  const profile = {
    level: activeLevel,
    appLang: lang,
    weakTopics: recentWeakTopics,
  };

  // Key-gated notice when no API key saved
  const renderMissingKeyBanner = () => (
    <div className="card stack-md" style={{ borderColor: 'var(--accent)' }}>
      <div className="row-wrap">
        <KeyRound size={22} color="var(--accent)" />
        <h3 style={{ margin: 0 }}>
          {t(lang, 'AI মোড চালু করতে Gemini API Key যোগ করুন', 'Add a Gemini API Key to Unlock AI Mode')}
        </h3>
      </div>
      <p style={{ margin: 0 }}>
        {t(
          lang,
          'এই মুহূর্তে আপনার কোনো API Key সংরক্ষিত নেই। চিন্তার কিছু নেই — অ্যাপের ৭৫টি ইউনিট, ২৪০১টি শব্দ, অডিও, দক্ষতা অনুশীলন ও মক পরীক্ষা সম্পূর্ণ অফলাইনে আগের মতোই কাজ করছে! AI টিউটর চ্যাট, ভয়েস রোল-প্লে ও ডায়নামিক প্রশ্ন তৈরি করতে Settings-এ গিয়ে একটি ফ্রি Google AI Studio Key যোগ করুন।',
          'No Gemini API key is currently saved. All 75 built-in units, 2,401 words, offline TTS audio, skills practice, and mock exams continue to work offline as usual. To unlock AI Tutor Chat, Speaking Partner, and personalised AI generation, add your free Google AI Studio key in Settings.'
        )}
      </p>
      <div className="row-wrap">
        <button type="button" className="btn-primary" onClick={onOpenSettings}>
          <KeyRound size={16} />
          {t(lang, 'Settings-এ গিয়ে Key যোগ করুন', 'Go to Settings to Add Key')}
        </button>
      </div>
    </div>
  );

  // Handlers
  const handleSendChat = async () => {
    if (!chatInput.trim() || chatBusy) return;
    const msg = chatInput.trim();
    setChatInput('');
    setChatError(null);
    const nextHistory = [...chatMessages, { role: 'user' as const, text: msg }];
    setChatMessages(nextHistory);
    setChatBusy(true);

    const res = await runTutorChat(
      aiCredentials,
      profile,
      nextHistory.map((m) => ({ role: m.role, text: m.text })),
      msg
    );
    setChatBusy(false);

    if (res.ok) {
      setChatMessages((prev) => [
        ...prev,
        { role: 'assistant', text: res.data.replyDe, structured: res.data },
      ]);
      onRecordSkillXP('sprechen', 8, 2);
    } else {
      setChatError(t(lang, res.messageBn, res.messageEn));
    }
  };

  const handleFixSentence = async () => {
    if (!sentenceToFix.trim() || chatBusy) return;
    setChatError(null);
    setChatBusy(true);
    const res = await runFixSentence(aiCredentials, profile, sentenceToFix.trim());
    setChatBusy(false);
    if (res.ok) {
      setFixResult(res.data);
      onRecordSkillXP('sprechen', 8, 2);
    } else {
      setChatError(t(lang, res.messageBn, res.messageEn));
    }
  };

  const startRoleplayScene = async (scene: RoleplayScene) => {
    await stopSpeaking();
    setSelectedScene(scene);
    setRpTurns([{ speaker: 'AI', de: scene.openingDe, bn: scene.openingBn, en: scene.openingEn }]);
    setRpReport(null);
    setRpError(null);
    setRpHint('');
    setRpInput('');
    void speakGerman(scene.openingDe, settings.ttsSpeed === 'slow' ? 'slow' : 'normal');
  };

  const sendRoleplayTurn = async (text: string) => {
    const clean = text.trim();
    if (!clean || rpBusy) return;
    setRpInput('');
    setRpError(null);
    const nextTurns = [...rpTurns, { speaker: 'Learner' as const, de: clean }];
    setRpTurns(nextTurns);
    setRpBusy(true);

    const res = await runSpeakingTurn(aiCredentials, profile, {
      sceneTitle: selectedScene.titleDe,
      sceneContextDe: selectedScene.contextDe,
      turns: nextTurns.map((turn) => ({ speaker: turn.speaker, text: turn.de })),
      learnerUtterance: clean,
    });
    setRpBusy(false);

    if (res.ok) {
      setRpTurns((prev) => [
        ...prev,
        {
          speaker: 'AI',
          de: res.data.partnerReplyDe,
          bn: res.data.partnerReplyBn,
          en: res.data.partnerReplyEn,
        },
      ]);
      setRpHint(res.data.hintDe);
      void speakGerman(res.data.partnerReplyDe, settings.ttsSpeed === 'slow' ? 'slow' : 'normal');
    } else {
      setRpError(t(lang, res.messageBn, res.messageEn));
    }
  };

  const finishRoleplayScene = async () => {
    if (rpTurns.length < 2 || rpBusy) return;
    setRpBusy(true);
    setRpError(null);
    const res = await runSpeakingReport(aiCredentials, profile, {
      sceneTitle: selectedScene.titleDe,
      turns: rpTurns.map((turn) => ({ speaker: turn.speaker, text: turn.de })),
    });
    setRpBusy(false);
    if (res.ok) {
      setRpReport(res.data);
      onRecordSkillXP('sprechen', 20, 5);
    } else {
      setRpError(t(lang, res.messageBn, res.messageEn));
    }
  };

  const handleGeneratePersonalisedDrills = async () => {
    setPracticeBusy(true);
    setPracticeError(null);
    const last30Mistakes = Object.values(progress.mistakes)
      .sort((a, b) => b.updatedAt - a.updatedAt)
      .slice(0, 30)
      .map((m) => ({
        promptDe: m.promptDe,
        userAnswer: m.userAnswer,
        correctAnswer: m.correctAnswer,
      }));

    const res = await generatePersonalisedDrills(aiCredentials, profile, last30Mistakes);
    setPracticeBusy(false);

    if (res.ok) {
      const updated = appendDrillPackToCache(res.data);
      setCache(updated);
      setActivePack(res.data);
      setDrillIdx(0);
      setDrillSelected('');
      setDrillTilesBuilt([]);
      setDrillChecked(false);
      setDrillCorrectCount(0);
    } else {
      setPracticeError(t(lang, res.messageBn, res.messageEn));
    }
  };

  const handleGenerateHoeren = async () => {
    if (!dynTopic.trim()) return;
    setPracticeBusy(true);
    setPracticeError(null);
    const res = await generateDynamicHoeren(aiCredentials, profile, dynTopic.trim());
    setPracticeBusy(false);
    if (res.ok) {
      setCache(appendHoerenToCache(res.data));
      setActiveHoeren(res.data);
      setHoerenAns({});
      setHoerenChecked(false);
    } else {
      setPracticeError(t(lang, res.messageBn, res.messageEn));
    }
  };

  const handleGenerateLesen = async () => {
    if (!dynTopic.trim()) return;
    setPracticeBusy(true);
    setPracticeError(null);
    const res = await generateDynamicLesen(aiCredentials, profile, dynTopic.trim(), dynGenre);
    setPracticeBusy(false);
    if (res.ok) {
      setCache(appendLesenToCache(res.data));
      setActiveLesen(res.data);
      setLesenAns({});
      setLesenChecked(false);
    } else {
      setPracticeError(t(lang, res.messageBn, res.messageEn));
    }
  };

  const currentDrill = activePack?.exercises[drillIdx];
  const drillBuiltAnswer =
    currentDrill?.tiles && drillTilesBuilt.length > 0
      ? drillTilesBuilt.map((i) => currentDrill.tiles![i]).join(' ')
      : '';
  const effectiveDrillAnswer =
    currentDrill?.type === 'sentence_builder' ? drillBuiltAnswer : drillSelected;

  return (
    <div className="stack-md">
      <div className="row-wrap" style={{ justifyContent: 'space-between' }}>
        <div>
          <h2 style={{ margin: 0 }}>
            <Sparkles size={20} style={{ verticalAlign: 'middle', marginRight: '0.4rem' }} />
            {t(lang, 'AI টিউটর ও স্মার্ট অনুশীলন', 'AI Tutor & Smart Practice')}
          </h2>
          <p className="muted" style={{ margin: '0.2rem 0 0', fontSize: '0.88rem' }}>
            {t(
              lang,
              'ব্যক্তিগত জার্মান টিউটর, ভয়েস রোল-প্লে এবং ভুলভিত্তিক নতুন অনুশীলন।',
              'Personalised German tutor, spoken role-play, and dynamic weak-point drills.'
            )}
          </p>
        </div>

        <div className="row-wrap">
          {(['A1', 'A2', 'B1'] as CEFRLevel[]).map((lvl) => (
            <button
              key={lvl}
              type="button"
              className={`pill-btn ${activeLevel === lvl ? 'active' : ''}`}
              onClick={() => setActiveLevel(lvl)}
            >
              {lvl}
            </button>
          ))}
        </div>
      </div>

      {!hasKey && renderMissingKeyBanner()}

      {hasKey && (
        <div className="row-wrap">
          <button
            type="button"
            className={`pill-btn ${subTab === 'chat' ? 'active' : ''}`}
            onClick={() => setSubTab('chat')}
          >
            <MessageSquare size={15} />
            {t(lang, 'টিউটর চ্যাট ও বাক্য সংশোধন', 'Tutor Chat & Fix')}
          </button>
          <button
            type="button"
            className={`pill-btn ${subTab === 'speaking' ? 'active' : ''}`}
            onClick={() => setSubTab('speaking')}
          >
            <Mic size={15} />
            {t(lang, 'স্পিকিং রোল-প্লে', 'Speaking Partner')}
          </button>
          <button
            type="button"
            className={`pill-btn ${subTab === 'practice' ? 'active' : ''}`}
            onClick={() => setSubTab('practice')}
          >
            <Wand2 size={15} />
            {t(lang, 'ব্যক্তিগত অনুশীলন / Hören / Lesen', 'Practice / Listen / Read')}
          </button>
        </div>
      )}

      {/* ============================================================ */}
      {/* TAB 1: TUTOR CHAT + FIX MY SENTENCE */}
      {/* ============================================================ */}
      {hasKey && subTab === 'chat' && (
        <div className="card stack-md">
          <div className="row-wrap">
            <button
              type="button"
              className={`pill-btn ${chatMode === 'free' ? 'active' : ''}`}
              onClick={() => setChatMode('free')}
            >
              <Bot size={15} />
              {t(lang, 'মুক্ত টিউটর চ্যাট', 'Free Tutor Chat')}
            </button>
            <button
              type="button"
              className={`pill-btn ${chatMode === 'fix' ? 'active' : ''}`}
              onClick={() => setChatMode('fix')}
            >
              <Wand2 size={15} />
              {t(lang, 'আমার বাক্য ঠিক করুন', 'Fix My Sentence')}
            </button>
          </div>

          {chatError && (
            <div style={{ color: 'var(--danger)', fontWeight: 600, fontSize: '0.88rem' }}>
              {chatError}
            </div>
          )}

          {chatMode === 'free' ? (
            <div className="stack-md">
              <div className="stack-sm">
                {chatMessages.length === 0 && (
                  <p className="muted" style={{ margin: 0 }}>
                    {t(
                      lang,
                      'বাংলা, ইংরেজি বা জার্মান যেকোনো ভাষায় প্রশ্ন করুন (যেমন: "weil আর deshalb-এর পার্থক্য কী?" বা জার্মানে কথা শুরু করুন)।',
                      'Ask anything in Bengali, English, or German (e.g. "How do I ask for an Anmeldung appointment?").'
                    )}
                  </p>
                )}

                {chatMessages.map((msg, i) => (
                  <div
                    key={i}
                    className="dialogue-bubble stack-sm"
                    style={{
                      background: msg.role === 'user' ? 'var(--primary-soft)' : 'var(--surface-alt)',
                    }}
                  >
                    <strong style={{ fontSize: '0.82rem' }}>
                      {msg.role === 'user' ? t(lang, 'আপনি:', 'You:') : `Tutor (${activeLevel}):`}
                    </strong>

                    {msg.structured ? (
                      <div className="stack-sm">
                        {msg.structured.germanSentences.map((gs, idx) => (
                          <div
                            key={idx}
                            className="dialogue-bubble row-wrap"
                            style={{ justifyContent: 'space-between', background: 'var(--surface)' }}
                          >
                            <div style={{ flex: '1 1 200px' }}>
                              <div style={{ fontWeight: 700 }}>{gs.de}</div>
                              <div className="muted" style={{ fontSize: '0.84rem' }}>
                                {t(lang, gs.bn, gs.en)}
                              </div>
                            </div>
                            <AudioButton text={gs.de} lang={lang} compact />
                          </div>
                        ))}
                        <div style={{ fontSize: '0.92rem' }}>
                          {t(lang, msg.structured.explanationBn, msg.structured.explanationEn)}
                        </div>
                        <div className="row-wrap" style={{ justifyContent: 'space-between' }}>
                          <span style={{ fontWeight: 600, color: 'var(--primary)' }}>
                            → {msg.structured.followUpQuestionDe}
                          </span>
                          <AudioButton
                            text={msg.structured.followUpQuestionDe}
                            lang={lang}
                            compact
                            showSlowOption={false}
                          />
                        </div>
                        <AIDisclaimerBar lang={lang} feature="tutor_chat" snippet={msg.structured.replyDe} />
                      </div>
                    ) : (
                      <div>{msg.text}</div>
                    )}
                  </div>
                ))}
              </div>

              <div className="row-wrap">
                <input
                  type="text"
                  value={chatInput}
                  onChange={(e) => setChatInput(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter') void handleSendChat();
                  }}
                  placeholder={t(
                    lang,
                    'বাংলা, ইংরেজি বা জার্মানে লিখুন...',
                    'Write in Bengali, English, or German...'
                  )}
                  style={{
                    flex: '1 1 220px',
                    padding: '0.65rem 0.8rem',
                    borderRadius: '10px',
                    border: '1px solid var(--border)',
                    background: 'var(--surface-alt)',
                    color: 'var(--text)',
                  }}
                />
                <button
                  type="button"
                  className="btn-primary"
                  disabled={!chatInput.trim() || chatBusy}
                  onClick={() => void handleSendChat()}
                >
                  <Send size={15} />
                  {chatBusy ? t(lang, 'লিখছে...', 'Thinking...') : t(lang, 'পাঠান', 'Send')}
                </button>
              </div>
            </div>
          ) : (
            <div className="stack-md">
              <textarea
                rows={3}
                value={sentenceToFix}
                onChange={(e) => setSentenceToFix(e.target.value)}
                placeholder={t(
                  lang,
                  'আপনার লেখা একটি জার্মান বাক্য লিখুন (যেমন: Gestern ich habe gegangen nach Arbeit)...',
                  'Type a German sentence to check...'
                )}
                style={{
                  width: '100%',
                  padding: '0.7rem',
                  borderRadius: '10px',
                  border: '1px solid var(--border)',
                  background: 'var(--surface-alt)',
                  color: 'var(--text)',
                }}
              />
              <div>
                <button
                  type="button"
                  className="btn-primary"
                  disabled={!sentenceToFix.trim() || chatBusy}
                  onClick={() => void handleFixSentence()}
                >
                  <Wand2 size={15} />
                  {chatBusy ? t(lang, 'যাচাই হচ্ছে...', 'Checking...') : t(lang, 'বাক্য ঠিক করুন', 'Fix My Sentence')}
                </button>
              </div>

              {fixResult && (
                <div className="dialogue-bubble stack-sm" style={{ background: 'var(--primary-soft)' }}>
                  <div className="row-wrap" style={{ justifyContent: 'space-between' }}>
                    <strong style={{ fontSize: '1.08rem', color: 'var(--success)' }}>
                      {fixResult.correctedDe}
                    </strong>
                    <AudioButton text={fixResult.correctedDe} lang={lang} compact />
                  </div>
                  <div>{t(lang, fixResult.summaryBn, fixResult.summaryEn)}</div>

                  {fixResult.mistakes.map((m, idx) => (
                    <div key={idx} className="dialogue-bubble" style={{ background: 'var(--surface)' }}>
                      <del style={{ color: 'var(--danger)', marginRight: '0.45rem' }}>
                        {m.wrongPart}
                      </del>
                      <strong style={{ color: 'var(--success)' }}>{m.fixedPart}</strong>
                      <div className="muted" style={{ fontSize: '0.86rem' }}>
                        {t(lang, m.reasonBn, m.reasonEn)}
                      </div>
                    </div>
                  ))}

                  <div className="dialogue-bubble row-wrap" style={{ justifyContent: 'space-between', background: 'var(--surface)' }}>
                    <div>
                      <div style={{ fontSize: '0.78rem', fontWeight: 700 }}>
                        {t(lang, 'অনুশীলনের জন্য একই রকম বাক্য:', 'Similar practice sentence:')}
                      </div>
                      <div style={{ fontWeight: 700 }}>{fixResult.practiceSentenceDe}</div>
                      <div className="muted" style={{ fontSize: '0.84rem' }}>
                        {t(lang, fixResult.practiceSentenceBn, fixResult.practiceSentenceEn)}
                      </div>
                    </div>
                    <AudioButton text={fixResult.practiceSentenceDe} lang={lang} compact />
                  </div>

                  <AIDisclaimerBar lang={lang} feature="fix_sentence" snippet={fixResult.correctedDe} />
                </div>
              )}
            </div>
          )}
        </div>
      )}

      {/* ============================================================ */}
      {/* TAB 2: SPEAKING PARTNER (ROLEPLAY) */}
      {/* ============================================================ */}
      {hasKey && subTab === 'speaking' && (
        <div className="stack-md">
          <div className="card stack-sm">
            <strong>{t(lang, 'বাস্তব বা পরীক্ষার দৃশ্যপট বেছে নিন:', 'Choose a Real-Life or Exam Scene:')}</strong>
            <div className="row-wrap">
              {ROLEPLAY_SCENES.map((sc) => (
                <button
                  key={sc.id}
                  type="button"
                  className={`pill-btn ${selectedScene.id === sc.id && rpTurns.length > 0 ? 'active' : ''}`}
                  onClick={() => void startRoleplayScene(sc)}
                >
                  {sc.category === 'exam' ? '🎓 ' : '🏙️ '}
                  {sc.titleDe}
                </button>
              ))}
            </div>
          </div>

          {rpTurns.length > 0 && (
            <div className="card stack-md">
              <div className="row-wrap" style={{ justifyContent: 'space-between' }}>
                <div>
                  <h3 style={{ margin: 0 }}>{selectedScene.titleDe}</h3>
                  <div className="muted" style={{ fontSize: '0.85rem' }}>
                    {t(lang, selectedScene.titleBn, selectedScene.titleEn)}
                  </div>
                </div>
                <button
                  type="button"
                  className="btn-secondary"
                  disabled={rpTurns.length < 2 || rpBusy}
                  onClick={() => void finishRoleplayScene()}
                >
                  {t(lang, 'সংলাপ শেষ ও রিপোর্ট দেখুন', 'End Scene & Get Report')}
                </button>
              </div>

              {rpError && (
                <div style={{ color: 'var(--danger)', fontWeight: 600 }}>{rpError}</div>
              )}

              <div className="stack-sm">
                {rpTurns.map((turn, idx) => (
                  <div
                    key={idx}
                    className="dialogue-bubble row-wrap"
                    style={{
                      justifyContent: 'space-between',
                      background: turn.speaker === 'Learner' ? 'var(--primary-soft)' : 'var(--surface-alt)',
                    }}
                  >
                    <div style={{ flex: '1 1 200px' }}>
                      <strong style={{ fontSize: '0.8rem' }}>
                        {turn.speaker === 'Learner' ? t(lang, 'আপনি:', 'You:') : `${selectedScene.titleDe}:`}
                      </strong>
                      <div style={{ fontWeight: 600 }}>{turn.de}</div>
                      {turn.bn && (
                        <div className="muted" style={{ fontSize: '0.84rem' }}>
                          {t(lang, turn.bn, turn.en ?? turn.bn)}
                        </div>
                      )}
                    </div>
                    <AudioButton text={turn.de} lang={lang} compact />
                  </div>
                ))}
              </div>

              {rpHint && (
                <div className="muted" style={{ fontSize: '0.84rem' }}>
                  {t(lang, 'পরামর্শ (উদাহরণ উত্তর):', 'Suggested reply idea:')} <strong>{rpHint}</strong>
                </div>
              )}

              <div className="row-wrap">
                <button
                  type="button"
                  className="btn-primary"
                  disabled={rpListening || rpBusy}
                  onClick={async () => {
                    setRpListening(true);
                    const speech = await listenGermanSpeech();
                    setRpListening(false);
                    if (speech.transcript) {
                      await sendRoleplayTurn(speech.transcript);
                    } else if (speech.error) {
                      setRpError(speech.error);
                    }
                  }}
                >
                  <Mic size={15} />
                  {rpListening ? t(lang, 'শুনছি...', 'Listening...') : t(lang, 'মাইকে বলুন', 'Speak Now')}
                </button>
                <input
                  type="text"
                  value={rpInput}
                  onChange={(e) => setRpInput(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter') void sendRoleplayTurn(rpInput);
                  }}
                  placeholder={t(lang, 'অথবা লিখে উত্তর দিন...', 'Or type your German reply...')}
                  style={{
                    flex: '1 1 200px',
                    padding: '0.55rem 0.75rem',
                    borderRadius: '10px',
                    border: '1px solid var(--border)',
                    background: 'var(--surface-alt)',
                    color: 'var(--text)',
                  }}
                />
                <button
                  type="button"
                  className="btn-secondary"
                  disabled={!rpInput.trim() || rpBusy}
                  onClick={() => void sendRoleplayTurn(rpInput)}
                >
                  {rpBusy ? t(lang, 'অপেক্ষা করুন...', 'Sending...') : t(lang, 'পাঠান', 'Send')}
                </button>
              </div>

              {rpReport && (
                <div className="dialogue-bubble stack-sm" style={{ borderColor: 'var(--primary)', background: 'var(--primary-soft)' }}>
                  <div className="row-wrap" style={{ justifyContent: 'space-between' }}>
                    <strong>{t(lang, 'স্পিকিং রিপোর্ট', 'Speaking Partner Report')}</strong>
                    <span className="article-badge article-das">
                      {t(lang, 'আনুমানিক স্কোর — সরকারি পরীক্ষার নম্বর নয়', 'Estimate, not official')}
                    </span>
                  </div>

                  <div className="row-wrap">
                    <span className="pill-btn" style={{ cursor: 'default' }}>
                      {t(lang, 'কাজ সম্পাদন:', 'Task Fulfilment:')} {rpReport.scores.taskFulfilment}/10
                    </span>
                    <span className="pill-btn" style={{ cursor: 'default' }}>
                      {t(lang, 'শব্দভান্ডার:', 'Vocabulary:')} {rpReport.scores.vocabulary}/10
                    </span>
                    <span className="pill-btn" style={{ cursor: 'default' }}>
                      {t(lang, 'ব্যাকরণ:', 'Grammar:')} {rpReport.scores.grammar}/10
                    </span>
                  </div>

                  <div>{t(lang, rpReport.overallSummaryBn, rpReport.overallSummaryEn)}</div>

                  <div className="dialogue-bubble" style={{ background: 'var(--surface)' }}>
                    <strong>
                      {t(
                        lang,
                        'উচ্চারণ নোট (আনুমানিক — স্পিচ-টু-টেক্সট ট্রান্সক্রিপ্ট অনুযায়ী):',
                        'Pronunciation Notes (approximate, transcript-based):'
                      )}
                    </strong>
                    <div style={{ fontSize: '0.88rem', marginTop: '0.2rem' }}>
                      {t(lang, rpReport.pronunciationNotesBn, rpReport.pronunciationNotesEn)}
                    </div>
                  </div>

                  {rpReport.betterPhrases.length > 0 && (
                    <div className="stack-sm">
                      <strong style={{ fontSize: '0.86rem' }}>
                        {t(lang, 'আরও সুন্দর বাক্যাংশ:', 'Better Phrases to Use:')}
                      </strong>
                      {rpReport.betterPhrases.map((bp, i) => (
                        <div key={i} className="dialogue-bubble row-wrap" style={{ justifyContent: 'space-between', background: 'var(--surface)' }}>
                          <div>
                            <strong>{bp.de}</strong>
                            <div className="muted" style={{ fontSize: '0.82rem' }}>{t(lang, bp.bn, bp.en)}</div>
                          </div>
                          <AudioButton text={bp.de} lang={lang} compact showSlowOption={false} />
                        </div>
                      ))}
                    </div>
                  )}

                  <AIDisclaimerBar lang={lang} feature="speaking_report" snippet={rpReport.overallSummaryEn} />
                </div>
              )}
            </div>
          )}
        </div>
      )}

      {/* ============================================================ */}
      {/* TAB 3: PERSONALISED EXERCISES, DYNAMIC HÖREN & DYNAMIC LESEN */}
      {/* Offline cached packs remain playable even if key is removed later! */}
      {/* ============================================================ */}
      {(hasKey || cache.drillPacks.length > 0 || cache.hoerenTasks.length > 0 || cache.lesenTasks.length > 0) &&
        (!hasKey || subTab === 'practice') && (
          <div className="stack-md">
            <div className="row-wrap">
              <button
                type="button"
                className={`pill-btn ${practiceTab === 'drills' ? 'active' : ''}`}
                onClick={() => setPracticeTab('drills')}
              >
                <Wand2 size={14} />
                {t(lang, 'ভুলভিত্তিক অনুশীলন', 'Personalised Drills')} ({cache.drillPacks.length})
              </button>
              <button
                type="button"
                className={`pill-btn ${practiceTab === 'hoeren' ? 'active' : ''}`}
                onClick={() => setPracticeTab('hoeren')}
              >
                <Headphones size={14} />
                {t(lang, 'ডায়নামিক Hören', 'Dynamic Hören')} ({cache.hoerenTasks.length})
              </button>
              <button
                type="button"
                className={`pill-btn ${practiceTab === 'lesen' ? 'active' : ''}`}
                onClick={() => setPracticeTab('lesen')}
              >
                <FileText size={14} />
                {t(lang, 'ডায়নামিক Lesen', 'Dynamic Lesen')} ({cache.lesenTasks.length})
              </button>
            </div>

            {practiceError && (
              <div style={{ color: 'var(--danger)', fontWeight: 600 }}>{practiceError}</div>
            )}

            {/* 3A: PERSONALISED DRILLS ("MAKE ME PRACTICE") */}
            {practiceTab === 'drills' && (
              <div className="stack-md">
                {hasKey && (
                  <div className="card row-wrap" style={{ justifyContent: 'space-between' }}>
                    <div>
                      <strong>
                        {t(
                          lang,
                          'শেষ ৩০টি ভুল ও দুর্বল অধ্যায় থেকে নতুন ১০–১৫টি অনুশীলন তৈরি করুন',
                          'Generate fresh exercises from your last 30 mistakes & weak topics'
                        )}
                      </strong>
                      <div className="muted" style={{ fontSize: '0.84rem' }}>
                        {t(
                          lang,
                          'তৈরি হওয়া অনুশীলন অফলাইনে সেভ থাকে ও ভুলের ঝুড়ি/SRS-এ যুক্ত হয়।',
                          'Saved offline automatically and integrated into your SRS & Mistakes decks.'
                        )}
                      </div>
                    </div>
                    <button
                      type="button"
                      className="btn-primary"
                      disabled={practiceBusy}
                      onClick={() => void handleGeneratePersonalisedDrills()}
                    >
                      <Wand2 size={16} />
                      {practiceBusy
                        ? t(lang, 'তৈরি হচ্ছে...', 'Generating...')
                        : t(lang, 'আমাকে অনুশীলন দাও (Make me practice)', 'Make me practice')}
                    </button>
                  </div>
                )}

                {cache.drillPacks.length > 0 && (
                  <div className="row-wrap">
                    {cache.drillPacks.map((pk) => (
                      <button
                        key={pk.id}
                        type="button"
                        className={`pill-btn ${activePack?.id === pk.id ? 'active' : ''}`}
                        onClick={() => {
                          setActivePack(pk);
                          setDrillIdx(0);
                          setDrillSelected('');
                          setDrillTilesBuilt([]);
                          setDrillChecked(false);
                          setDrillCorrectCount(0);
                        }}
                      >
                        [{pk.level}] {t(lang, pk.titleBn, pk.titleEn)} ({pk.exercises.length})
                      </button>
                    ))}
                  </div>
                )}

                {activePack && currentDrill && (
                  <div className="card stack-md">
                    <div className="row-wrap" style={{ justifyContent: 'space-between' }}>
                      <span className="article-badge article-der">
                        {currentDrill.sourceKind} • {drillIdx + 1} / {activePack.exercises.length}
                      </span>
                      <span className="muted" style={{ fontSize: '0.84rem' }}>
                        {t(lang, 'সঠিক:', 'Correct:')} {drillCorrectCount}
                      </span>
                    </div>

                    <h3 style={{ margin: 0 }}>{t(lang, currentDrill.promptBn, currentDrill.promptEn)}</h3>
                    {currentDrill.promptDe && (
                      <div className="dialogue-bubble row-wrap" style={{ justifyContent: 'space-between' }}>
                        <strong>{currentDrill.promptDe}</strong>
                        <AudioButton text={currentDrill.audioText || currentDrill.promptDe} lang={lang} compact />
                      </div>
                    )}

                    {currentDrill.type === 'sentence_builder' && currentDrill.tiles ? (
                      <div className="stack-sm">
                        <div className="dialogue-bubble" style={{ minHeight: '48px' }}>
                          {drillBuiltAnswer || t(lang, 'নিচের শব্দগুলোতে ট্যাপ করে বাক্য গড়ুন...', 'Tap words below...')}
                        </div>
                        <div className="row-wrap">
                          {currentDrill.tiles.map((tile, tIdx) => {
                            const used = drillTilesBuilt.includes(tIdx);
                            return (
                              <button
                                key={`${tile}-${tIdx}`}
                                type="button"
                                className={`pill-btn ${used ? 'active' : ''}`}
                                disabled={used || drillChecked}
                                onClick={() => setDrillTilesBuilt((prev) => [...prev, tIdx])}
                              >
                                {tile}
                              </button>
                            );
                          })}
                          {!drillChecked && drillTilesBuilt.length > 0 && (
                            <button
                              type="button"
                              className="pill-btn"
                              onClick={() => setDrillTilesBuilt([])}
                            >
                              {t(lang, 'মুছুন', 'Clear')}
                            </button>
                          )}
                        </div>
                      </div>
                    ) : (
                      <div className="stack-sm">
                        {(currentDrill.options ?? []).map((opt) => (
                          <button
                            key={opt}
                            type="button"
                            className={`pill-btn ${drillSelected === opt ? 'active' : ''}`}
                            disabled={drillChecked}
                            style={{ justifyContent: 'flex-start' }}
                            onClick={() => setDrillSelected(opt)}
                          >
                            {opt}
                          </button>
                        ))}
                      </div>
                    )}

                    <div className="row-wrap">
                      {!drillChecked ? (
                        <button
                          type="button"
                          className="btn-primary"
                          disabled={!effectiveDrillAnswer}
                          onClick={() => {
                            const ok = effectiveDrillAnswer === currentDrill.correctAnswer;
                            setDrillChecked(true);
                            if (ok) setDrillCorrectCount((c) => c + 1);
                            onRecordDrillResult(currentDrill, effectiveDrillAnswer, ok, currentDrill.focusWordDe);
                          }}
                        >
                          {t(lang, 'উত্তর যাচাই করুন', 'Check Answer')}
                        </button>
                      ) : (
                        <>
                          <div style={{ flex: '1 1 100%', fontWeight: 600 }}>
                            {effectiveDrillAnswer === currentDrill.correctAnswer ? (
                              <span style={{ color: 'var(--success)' }}>
                                <CheckCircle2 size={16} style={{ verticalAlign: 'middle' }} />{' '}
                                {t(lang, 'সঠিক!', 'Correct!')}
                              </span>
                            ) : (
                              <span style={{ color: 'var(--danger)' }}>
                                <XCircle size={16} style={{ verticalAlign: 'middle' }} />{' '}
                                {t(lang, 'সঠিক উত্তর:', 'Correct:')} {currentDrill.correctAnswer}
                              </span>
                            )}
                            <div className="muted" style={{ fontSize: '0.88rem', fontWeight: 400, marginTop: '0.2rem' }}>
                              {t(lang, currentDrill.explanationBn, currentDrill.explanationEn)}
                            </div>
                          </div>
                          {drillIdx + 1 < activePack.exercises.length && (
                            <button
                              type="button"
                              className="btn-primary"
                              onClick={() => {
                                setDrillIdx((i) => i + 1);
                                setDrillSelected('');
                                setDrillTilesBuilt([]);
                                setDrillChecked(false);
                              }}
                            >
                              {t(lang, 'পরবর্তী প্রশ্ন →', 'Next →')}
                            </button>
                          )}
                        </>
                      )}
                    </div>

                    <AIDisclaimerBar lang={lang} feature="personalised_drill" snippet={currentDrill.correctAnswer} />
                  </div>
                )}
              </div>
            )}

            {/* 3B: DYNAMIC HÖREN */}
            {practiceTab === 'hoeren' && (
              <div className="stack-md">
                {hasKey && (
                  <div className="card row-wrap">
                    <input
                      type="text"
                      value={dynTopic}
                      onChange={(e) => setDynTopic(e.target.value)}
                      placeholder={t(lang, 'বিষয় লিখুন (যেমন: Bahnhof, Arzt, Wohnung)...', 'Topic (e.g. Bahnhof, Arzt, Bank)...')}
                      style={{
                        flex: '1 1 210px',
                        padding: '0.55rem 0.75rem',
                        borderRadius: '10px',
                        border: '1px solid var(--border)',
                        background: 'var(--surface-alt)',
                        color: 'var(--text)',
                      }}
                    />
                    <button
                      type="button"
                      className="btn-primary"
                      disabled={practiceBusy || !dynTopic.trim()}
                      onClick={() => void handleGenerateHoeren()}
                    >
                      <Headphones size={15} />
                      {practiceBusy ? t(lang, 'তৈরি হচ্ছে...', 'Generating...') : t(lang, 'নতুন Hören তৈরি করুন', 'Generate Listening')}
                    </button>
                  </div>
                )}

                {cache.hoerenTasks.length > 0 && (
                  <div className="row-wrap">
                    {cache.hoerenTasks.map((h) => (
                      <button
                        key={h.id}
                        type="button"
                        className={`pill-btn ${activeHoeren?.id === h.id ? 'active' : ''}`}
                        onClick={() => {
                          setActiveHoeren(h);
                          setHoerenAns({});
                          setHoerenChecked(false);
                        }}
                      >
                        [{h.level}] {h.titleDe}
                      </button>
                    ))}
                  </div>
                )}

                {activeHoeren && (
                  <div className="card stack-md">
                    <h3 style={{ margin: 0 }}>{activeHoeren.titleDe}</h3>
                    <div className="row-wrap">
                      <button
                        type="button"
                        className="btn-primary"
                        onClick={async () => {
                          if (hoerenPlaying) {
                            await stopSpeaking();
                            setHoerenPlaying(false);
                            return;
                          }
                          setHoerenPlaying(true);
                          await speakDialogueSequence(activeHoeren.audioLines.map((l) => l.de), 'normal');
                          setHoerenPlaying(false);
                        }}
                      >
                        {hoerenPlaying ? <Square size={15} /> : <Play size={15} />}
                        {t(lang, 'স্বাভাবিক (1.0x)', 'Play 1.0x')}
                      </button>
                      <button
                        type="button"
                        className="btn-secondary"
                        onClick={async () => {
                          setHoerenPlaying(true);
                          await speakDialogueSequence(activeHoeren.audioLines.map((l) => l.de), 'slow');
                          setHoerenPlaying(false);
                        }}
                      >
                        <Snail size={15} />
                        {t(lang, 'ধীরে (0.7x)', 'Slow 0.7x')}
                      </button>
                    </div>

                    {activeHoeren.questions.map((q) => (
                      <div key={q.id} className="dialogue-bubble stack-sm">
                        <div style={{ fontWeight: 700 }}>{q.questionDe}</div>
                        <div className="row-wrap">
                          {q.options.map((o) => (
                            <button
                              key={o}
                              type="button"
                              disabled={hoerenChecked}
                              className={`pill-btn ${hoerenAns[q.id] === o ? 'active' : ''}`}
                              onClick={() => setHoerenAns((prev) => ({ ...prev, [q.id]: o }))}
                            >
                              {o}
                            </button>
                          ))}
                        </div>
                        {hoerenChecked && (
                          <div style={{ fontSize: '0.84rem', color: hoerenAns[q.id] === q.correctAnswer ? 'var(--success)' : 'var(--danger)' }}>
                            {t(lang, 'সঠিক:', 'Answer:')} {q.correctAnswer} — {t(lang, q.explanationBn, q.explanationEn)}
                          </div>
                        )}
                      </div>
                    ))}

                    {!hoerenChecked ? (
                      <button
                        type="button"
                        className="btn-primary"
                        onClick={() => {
                          setHoerenChecked(true);
                          onRecordSkillXP('hoeren', 18, 4);
                        }}
                      >
                        {t(lang, 'উত্তর যাচাই ও স্ক্রিপ্ট দেখুন', 'Check Answers & Reveal Transcript')}
                      </button>
                    ) : (
                      <div className="dialogue-bubble stack-sm">
                        <strong>{t(lang, 'অডিও স্ক্রিপ্ট:', 'Transcript:')}</strong>
                        {activeHoeren.audioLines.map((l, i) => (
                          <div key={i}>
                            <strong>{l.speaker}:</strong> {l.de}{' '}
                            <span className="muted">({t(lang, l.bn, l.en)})</span>
                          </div>
                        ))}
                      </div>
                    )}

                    <AIDisclaimerBar lang={lang} feature="dynamic_hoeren" snippet={activeHoeren.titleDe} />
                  </div>
                )}
              </div>
            )}

            {/* 3C: DYNAMIC LESEN */}
            {practiceTab === 'lesen' && (
              <div className="stack-md">
                {hasKey && (
                  <div className="card row-wrap">
                    <select
                      value={dynGenre}
                      onChange={(e) => setDynGenre(e.target.value as LesenTask['genre'])}
                      style={{
                        padding: '0.55rem',
                        borderRadius: '10px',
                        border: '1px solid var(--border)',
                        background: 'var(--surface-alt)',
                        color: 'var(--text)',
                      }}
                    >
                      <option value="email">E-Mail</option>
                      <option value="notice">Aushang / Notice</option>
                      <option value="ad">Anzeige / Ad</option>
                      <option value="text">Kurzer Text</option>
                    </select>
                    <input
                      type="text"
                      value={dynTopic}
                      onChange={(e) => setDynTopic(e.target.value)}
                      placeholder={t(lang, 'বিষয় লিখুন...', 'Topic...')}
                      style={{
                        flex: '1 1 180px',
                        padding: '0.55rem 0.75rem',
                        borderRadius: '10px',
                        border: '1px solid var(--border)',
                        background: 'var(--surface-alt)',
                        color: 'var(--text)',
                      }}
                    />
                    <button
                      type="button"
                      className="btn-primary"
                      disabled={practiceBusy || !dynTopic.trim()}
                      onClick={() => void handleGenerateLesen()}
                    >
                      <FileText size={15} />
                      {practiceBusy ? t(lang, 'তৈরি হচ্ছে...', 'Generating...') : t(lang, 'নতুন Lesen তৈরি করুন', 'Generate Reading')}
                    </button>
                  </div>
                )}

                {cache.lesenTasks.length > 0 && (
                  <div className="row-wrap">
                    {cache.lesenTasks.map((l) => (
                      <button
                        key={l.id}
                        type="button"
                        className={`pill-btn ${activeLesen?.id === l.id ? 'active' : ''}`}
                        onClick={() => {
                          setActiveLesen(l);
                          setLesenAns({});
                          setLesenChecked(false);
                        }}
                      >
                        [{l.level}] {l.titleDe}
                      </button>
                    ))}
                  </div>
                )}

                {activeLesen && (
                  <div className="card stack-md">
                    <h3 style={{ margin: 0 }}>{activeLesen.passageTitleDe}</h3>
                    <div className="dialogue-bubble" style={{ whiteSpace: 'pre-line', lineHeight: 1.65 }}>
                      {activeLesen.passageDe}
                    </div>
                    {activeLesen.questions.map((q) => (
                      <div key={q.id} className="dialogue-bubble stack-sm">
                        <div style={{ fontWeight: 700 }}>{q.questionDe}</div>
                        <div className="row-wrap">
                          {q.options.map((o) => (
                            <button
                              key={o}
                              type="button"
                              disabled={lesenChecked}
                              className={`pill-btn ${lesenAns[q.id] === o ? 'active' : ''}`}
                              onClick={() => setLesenAns((prev) => ({ ...prev, [q.id]: o }))}
                            >
                              {o}
                            </button>
                          ))}
                        </div>
                        {lesenChecked && (
                          <div style={{ fontSize: '0.84rem', color: lesenAns[q.id] === q.correctAnswer ? 'var(--success)' : 'var(--danger)' }}>
                            {t(lang, 'সঠিক:', 'Answer:')} {q.correctAnswer} — {t(lang, q.explanationBn, q.explanationEn)}
                          </div>
                        )}
                      </div>
                    ))}

                    {!lesenChecked && (
                      <button
                        type="button"
                        className="btn-primary"
                        onClick={() => {
                          setLesenChecked(true);
                          onRecordSkillXP('lesen', 18, 4);
                        }}
                      >
                        {t(lang, 'উত্তর যাচাই করুন', 'Check Answers')}
                      </button>
                    )}
                    <AIDisclaimerBar lang={lang} feature="dynamic_lesen" snippet={activeLesen.passageTitleDe} />
                  </div>
                )}
              </div>
            )}
          </div>
        )}
    </div>
  );
}
