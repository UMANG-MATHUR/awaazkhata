# Awaazkhata

Build a mobile-first React + TypeScript + Tailwind CSS web application called AwaazKhata, a multilingual, zero-touch voice ledger for Indian kirana store owners. Design it with a modern, high-craft fintech aesthetic inspired by top Dribbble mobile banking and micro-merchant UIs: crisp card elevation, soft off-white canvas (#F8FAFC), deep slate-indigo primary brand tones (#1E1B4B), warm amber/rose accents for pending credit (Udhaar), and vibrant emerald (#059669) for payments received (Jama), with generous whitespace, rounded 20px cards, tabular numbers (tabular-nums), minimum 16px body text, 26px+ bold balance figures, and zero login walls—opening directly into the active shopkeeper dashboard.

1. Strict Technical Guardrails (Prevent Runtime & Speech Bugs)
Safe Web Speech API Wrapper (useSpeechRecognition hook):

Safely type-check (window as any).SpeechRecognition || (window as any).webkitSpeechRecognition in TypeScript so builds never fail on missing DOM types.

Wrap recognition.start() and recognition.abort() in try/catch blocks, tracking an isListeningRef boolean to guarantee InvalidStateError never occurs when switching languages or double-tapping the mic.

Handle onerror gracefully: if event.error === 'not-allowed' or 'service-not-allowed' (common inside preview iframes) or the browser lacks SpeechRecognition, show a clean, non-blocking amber pill ("Mic blocked in preview mode — tap any sample chip below or type your command") while keeping the fallback text input bar and sample chips 100% functional.

Handle event.error === 'no-speech' by showing a friendly inline retry prompt ("Shoor zyada hai — kripya phir se bolein / Too noisy — please repeat name and amount") with a 1-tap "Retry Mic" button, never inserting empty or NaN entries.

Safe Speech Synthesis (TTS) Confirmation:

Wrap window.speechSynthesis in a feature check with a header Audio Readback Mute/Unmute toggle button. Cancel any queued utterance (speechSynthesis.cancel()) before speaking a new confirmation so audio never overlaps.

State Persistence: Persist all customers and transactions in localStorage under a versioned key (awaazkhata_v2) with schema validation on load and a discreet "Reset Demo Data" button in the footer.

2. Header & Dynamic 7-Language Localization
Sticky Mobile Top Bar: App logo mark + AwaazKhata title, a speaker mute/unmute icon button, and a horizontally scrollable, thumb-friendly Language Switcher Pill supporting:

हिंदी (hi-IN) — Labels: Udhaar / Jama

राजस्थानी (raj → maps recognition.lang to hi-IN so browsers never reject it) — Labels: Udhaar / Nakad Jama

ਪੰਜਾਬੀ (pa-IN) — Labels: Udhaar / Jama

मराठी (mr-IN) — Labels: Baki / Jama

తెలుగు (te-IN) — Labels: Appu / Jama

தமிழ் (ta-IN) — Labels: Kadan / Varavu

English (en-IN) — Labels: Credit / Paid

Switching the language pill must immediately update recognition.lang, swap the 3 clickable "Test Voice Sample" chips, and dynamically update all UI badges, summary card titles, and WhatsApp receipt templates.

3. Deterministic Multi-Script & Hybrid Number Parser (parseVoiceEntry.ts)
Build a dedicated TypeScript parser module that handles all native Indic scripts (Devanagari, Gurmukhi, Telugu, Tamil) returned by live SpeechRecognition AND Romanized transliteration used in text/sample chips:

Customer Matching: Fuzzy first-name matching against existing customers across scripts and honorifics (e.g., matching "Ramesh", "Ramesh bhau", "Ramesh ji", "Ramesh anna", "रमेश", "ਰਮੇਸ਼", "రమేష్", "ரமேஷ்" to existing "Ramesh Bhai"; matching "Sunita", "Sunita bhenji", "सुनीता", "ਸੁਨੀਤਾ", "సునీత", "சுனிதா" to "Sunita Ji"). If new-customer keywords (naya grahak, navo grahak, navin grahak, kotha customer, pudhu customer, new customer) are spoken, extract the new name (e.g., "Manoj") and create a customer profile automatically.

Transaction Type Detection: Detect payment keywords (jama, nakad, paid, varavu, jama kar diye, jama kara diya, jama kar ditte, jama kele, jama chesaru, varavu vechanga, जमा, ਜਮ੍ਹਾਂ) -> PAYMENT (reduces pending balance, adds to Today's Jama). Otherwise default to CREDIT (increases pending balance, adds to Total Udhaar).

Hybrid Amount Extraction: Extract numeric digits (180, ₹300, 220) AND spelled-out regional number words across all 7 languages (ek sau assi / ikk sau assi = 180, teen sau / tinn sau / teen-she / moodu vandala / munooru = 300, do sau bees / do sau veeh / donshe vees / rendu vandala iravai / irunooru irupathu = 220, ek-she pannas = 150). Never allow NaN or 0 amounts to commit silently.

Colloquial Unit Normalization: Convert regional fractional terms into clean standardized tags: paav / pavsher / paavu / kaal → 250g, aadha / addha / ardha / ara / arai kilo → 500g, sawa kilo → 1.25 kg.

4. Step-by-Step Counter Mode & Dashboard UI
Top Summary Strip: Two prominent side-by-side cards with soft gradient accents:

Total Udhaar / Credit Pending (Warm Amber/Rose card, dynamically summed across all customers).

Today's Jama / Received (Emerald Green card, dynamically updated on every payment).

Customer Khata List: Pre-seed 4 realistic Indian customers (Ramesh Bhai — ₹650 pending, Sunita Ji — ₹420 pending, Sharma Uncle — ₹1,150 pending, Priya — ₹180 pending) with avatar initials, last transaction timestamp, pending balance badge, and a green "WhatsApp" reminder button that opens a clean localized receipt preview modal with a "Copy / Share Receipt" action. Clicking any customer card smoothly expands an itemized transaction history drawer.

Bottom Sticky Voice Dock (Counter Mode):

Live Transcript & Parsed Entry Card: Appears smoothly above the dock when listening or immediately after parsing—displaying the raw transcript, structured pills (Customer, Credit/Payment, Normalized Items, ₹ Amount), an "Edit" button (allowing inline amount/name tweak), and a 6-second "Undo Last Entry" toast notification that cleanly reverts balances.

3 Clickable Sample Voice Chips (dynamically matched to active language):

hi-IN (Hindi): (1) "Ramesh bhai ke udhaar mein sawa kilo daal aur do packet doodh, ek sau assi rupaye likh do", (2) "Sunita ji ne teen sau rupaye jama kar diye", (3) "Naya grahak Manoj, ek paav paneer aur aadha kilo cheeni, do sau bees rupaye baki".

raj (Rajasthani): (1) "Ramesh bhai re khata ma sawa kilo daal aur do packet doodh, ek sau assi rupa udhaar likh de", (2) "Sunita ji teen sau rupa nakad jama kara diya", (3) "Navo grahak Manoj, ek paav paneer aur aadha kilo cheeni, do sau bees rupa baki likho".

pa-IN (Punjabi): (1) "Ramesh veer de khaate vich sawa kilo daal te do packet dudh, ikk sau assi rupaye udhaar likh de", (2) "Sunita bhenji ne tinn sau rupaye jama kar ditte", (3) "Nava grahak Manoj, ikk paav paneer te addha kilo khand, do sau veeh rupaye baki".

mr-IN (Marathi): (1) "Ramesh bhau chya khata madhe pavsher paneer ani ardha kilo sakhar, donshe vees rupaye baki liha", (2) "Sunita tai ni teen-she rupaye jama kele", (3) "Navin grahak Manoj, ek kilo tandul ani ardha kilo tel, ek-she pannas rupaye baki".

te-IN (Telugu): (1) "Ramesh anna khata lo ara kilo pappu, rendu packetlu paalu, noota enabhai rupayalu appu rayandi", (2) "Sunita garu moodu vandala rupayalu jama chesaru", (3) "Kotha customer Manoj, paavu kilo paneer, rendu vandala iravai rupayalu appu".

ta-IN (Tamil): (1) "Ramesh anna kanakkula arai kilo paruppu, rendu packet paal, nootri enbathu rubai kadan ezhuthunga", (2) "Sunita amma munooru rubai varavu vechanga", (3) "Pudhu customer Manoj, kaal kilo paneer, irunooru irupathu rubai kadan".

en-IN (English): (1) "Add one and a quarter kilo dal and two packets milk to Ramesh Bhai credit, 180 rupees", (2) "Sunita Ji paid 300 rupees jama", (3) "New customer Manoj, 250 grams paneer and half kilo sugar, 220 rupees credit".

Primary Action Row: A large, pulsing "Tap to Speak" microphone button (with animated soundwave bars while listening) paired with a compact text command input + Send button for silent/fallback entry.

This project was built with [Lovable](https://lovable.dev).

**Live app**: https://awaazkhata.lovable.app

## Build with Lovable

Continue developing this project in the [Lovable editor](https://lovable.dev/projects/bc20cbcf-7ae7-4278-9f31-b8ba5ec9fc4c).

- **Ship faster**: describe what you want to build and Lovable handles the code.
- **Stay in sync**: every change made in Lovable is committed straight to this repository.
- **Full ownership**: this code is yours. Push to `main` on GitHub and your changes sync back into Lovable, ready for your next prompt.

## Development

Prefer working locally? You need Node.js and npm — [install with nvm](https://github.com/nvm-sh/nvm#installing-and-updating).

```sh
git clone <this-repository-url>
cd <repository-name>
npm i
npm run dev
```
