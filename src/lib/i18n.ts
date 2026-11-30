export type LangCode = "hi" | "raj" | "pa" | "mr" | "te" | "ta" | "en";

export interface LangConfig {
  code: LangCode;
  native: string;
  /** BCP-47 tag passed to SpeechRecognition / SpeechSynthesis. Rajasthani maps to hi-IN. */
  speech: string;
  credit: string;
  paid: string;
  samples: [string, string, string];
  confirmCredit: (name: string, amt: string) => string;
  confirmPaid: (name: string, amt: string) => string;
  greet: (name: string) => string;
  balanceLine: string;
  closing: string;
}

export const LANGS: LangConfig[] = [
  {
    code: "hi", native: "हिंदी", speech: "hi-IN", credit: "Udhaar", paid: "Jama",
    samples: [
      "Ramesh bhai ke udhaar mein sawa kilo daal aur do packet doodh, ek sau assi rupaye likh do",
      "Sunita ji ne teen sau rupaye jama kar diye",
      "Naya grahak Manoj, ek paav paneer aur aadha kilo cheeni, do sau bees rupaye baki",
    ],
    confirmCredit: (n, a) => `${n} ke khate mein ${a} rupaye udhaar likh diya`,
    confirmPaid: (n, a) => `${n} se ${a} rupaye jama mil gaye`,
    greet: (n) => `Namaste ${n},`, balanceLine: "Aapka baaki udhaar", closing: "Kripya jaldi bhugtaan karein. Dhanyavaad!",
  },
  {
    code: "raj", native: "राजस्थानी", speech: "hi-IN", credit: "Udhaar", paid: "Nakad Jama",
    samples: [
      "Ramesh bhai re khata ma sawa kilo daal aur do packet doodh, ek sau assi rupa udhaar likh de",
      "Sunita ji teen sau rupa nakad jama kara diya",
      "Navo grahak Manoj, ek paav paneer aur aadha kilo cheeni, do sau bees rupa baki likho",
    ],
    confirmCredit: (n, a) => `${n} re khata ma ${a} rupa udhaar likh diyo`,
    confirmPaid: (n, a) => `${n} su ${a} rupa nakad jama mil gaya`,
    greet: (n) => `Ram Ram ${n} sa,`, balanceLine: "Thaaro baaki udhaar", closing: "Jaldi chukaa dijo sa. Ghano dhanyavaad!",
  },
  {
    code: "pa", native: "ਪੰਜਾਬੀ", speech: "pa-IN", credit: "Udhaar", paid: "Jama",
    samples: [
      "Ramesh veer de khaate vich sawa kilo daal te do packet dudh, ikk sau assi rupaye udhaar likh de",
      "Sunita bhenji ne tinn sau rupaye jama kar ditte",
      "Nava grahak Manoj, ikk paav paneer te addha kilo khand, do sau veeh rupaye baki",
    ],
    confirmCredit: (n, a) => `${n} de khaate vich ${a} rupaye udhaar likh ditte`,
    confirmPaid: (n, a) => `${n} ton ${a} rupaye jama ho gaye`,
    greet: (n) => `Sat Sri Akal ${n},`, balanceLine: "Tuhaada baaki udhaar", closing: "Kirpa karke jaldi bhugtaan karo. Dhanvaad!",
  },
  {
    code: "mr", native: "मराठी", speech: "mr-IN", credit: "Baki", paid: "Jama",
    samples: [
      "Ramesh bhau chya khata madhe pavsher paneer ani ardha kilo sakhar, donshe vees rupaye baki liha",
      "Sunita tai ni teen-she rupaye jama kele",
      "Navin grahak Manoj, ek kilo tandul ani ardha kilo tel, ek-she pannas rupaye baki",
    ],
    confirmCredit: (n, a) => `${n} chya khatyat ${a} rupaye baki lihile`,
    confirmPaid: (n, a) => `${n} kadun ${a} rupaye jama zale`,
    greet: (n) => `Namaskar ${n},`, balanceLine: "Tumchi baki rakkam", closing: "Krupaya lavkar bharna kara. Dhanyavaad!",
  },
  {
    code: "te", native: "తెలుగు", speech: "te-IN", credit: "Appu", paid: "Jama",
    samples: [
      "Ramesh anna khata lo ara kilo pappu, rendu packetlu paalu, noota enabhai rupayalu appu rayandi",
      "Sunita garu moodu vandala rupayalu jama chesaru",
      "Kotha customer Manoj, paavu kilo paneer, rendu vandala iravai rupayalu appu",
    ],
    confirmCredit: (n, a) => `${n} khata lo ${a} rupayalu appu raasamu`,
    confirmPaid: (n, a) => `${n} nundi ${a} rupayalu jama ayyindi`,
    greet: (n) => `Namaskaram ${n} garu,`, balanceLine: "Mee migilina appu", closing: "Dayachesi twaraga chellinchandi. Dhanyavaadalu!",
  },
  {
    code: "ta", native: "தமிழ்", speech: "ta-IN", credit: "Kadan", paid: "Varavu",
    samples: [
      "Ramesh anna kanakkula arai kilo paruppu, rendu packet paal, nootri enbathu rubai kadan ezhuthunga",
      "Sunita amma munooru rubai varavu vechanga",
      "Pudhu customer Manoj, kaal kilo paneer, irunooru irupathu rubai kadan",
    ],
    confirmCredit: (n, a) => `${n} kanakkil ${a} rubai kadan ezhuthiyachu`,
    confirmPaid: (n, a) => `${n} kitta irundhu ${a} rubai varavu vandhachu`,
    greet: (n) => `Vanakkam ${n},`, balanceLine: "Ungal baaki kadan", closing: "Dhayavu seidhu seekiram selutthungal. Nandri!",
  },
  {
    code: "en", native: "English", speech: "en-IN", credit: "Credit", paid: "Paid",
    samples: [
      "Add one and a quarter kilo dal and two packets milk to Ramesh Bhai credit, 180 rupees",
      "Sunita Ji paid 300 rupees jama",
      "New customer Manoj, 250 grams paneer and half kilo sugar, 220 rupees credit",
    ],
    confirmCredit: (n, a) => `${a} rupees credit added for ${n}`,
    confirmPaid: (n, a) => `${a} rupees received from ${n}`,
    greet: (n) => `Hello ${n},`, balanceLine: "Your pending balance", closing: "Kindly clear it at your convenience. Thank you!",
  },
];

export const getLang = (code: LangCode): LangConfig => LANGS.find((l) => l.code === code) ?? LANGS[0]!;
