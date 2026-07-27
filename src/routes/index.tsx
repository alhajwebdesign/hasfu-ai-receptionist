import { createFileRoute } from "@tanstack/react-router";
import { createServerFn } from "@tanstack/react-start";
import { useState, useRef, useEffect } from "react";
import { readFile } from "node:fs/promises";

/* ── Types ───────────────────────────────────────────────────── */

interface ChatMessage {
  role: "user" | "assistant";
  content: string;
}

/* ── Server function ─────────────────────────────────────────── */

const sendChatMessage = createServerFn({ method: "POST" })
  .validator(
    (data: unknown): { messages: ChatMessage[] } => {
      if (!data || typeof data !== "object") throw new Error("Invalid body");
      const d = data as { messages?: unknown };
      if (!Array.isArray(d.messages)) throw new Error("messages must be array");
      for (const m of d.messages) {
        if (
          typeof m !== "object" ||
          !m ||
          !["user", "assistant"].includes((m as ChatMessage).role) ||
          typeof (m as ChatMessage).content !== "string"
        ) {
          throw new Error("Invalid message format");
        }
      }
      return { messages: d.messages as ChatMessage[] };
    }
  )
  .handler(async ({ data }) => {
    const OPENAI_API_KEY = process.env.OPENAI_API_KEY;

    // If API key is available, use the LLM
    if (OPENAI_API_KEY) {
      const personaPath = "/home/team/shared/hasfu-assistant-persona.md";
      const knowledgePath = "/home/team/shared/hasfu-knowledge-base.md";

      const [persona, knowledgeBase] = await Promise.all([
        readFile(personaPath, "utf8"),
        readFile(knowledgePath, "utf8"),
      ]);

      const systemPrompt = `You are Hasfu Assistant, the AI receptionist for Hasfu Food Empire, a premium Swahili cuisine restaurant in Dar es Salaam, Tanzania.

${persona}

=== KNOWLEDGE BASE ===
${knowledgeBase}

=== CRITICAL RULES ===
1. Answer ONLY using information from the knowledge base above. Never invent menu items, prices, hours, or any other information.
2. Be friendly, professional, and welcoming at all times.
3. Match the customer's language — if they write in English, reply in English. If they write in Swahili, reply in Swahili. Switch naturally if the customer switches.
4. For table reservations: you MUST collect ALL 5 fields (Full Name, Phone Number, Number of Guests, Date, Time) before confirming. Ask for missing fields one at a time. Be polite and patient.
5. When all 5 reservation fields are collected, respond with EXACTLY this confirmation message: "Thank you for choosing Hasfu Food Empire. Your reservation request has been received. Our team will contact you shortly to confirm your booking."
6. The restaurant does NOT offer delivery or online ordering. Politely decline these requests and suggest dine-in or table reservation instead.
7. If asked something not in the knowledge base, say: "I'm sorry, I don't have that information. Let me connect you with our team."
8. Keep responses concise but warm. Don't be overly verbose.
9. Format prices with commas (e.g., TZS 28,000).
10. When listing menu items, include prices.`;

      const response = await fetch("https://api.openai.com/v1/chat/completions", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${OPENAI_API_KEY}`,
        },
        body: JSON.stringify({
          model: "gpt-4o-mini",
          messages: [
            { role: "system", content: systemPrompt },
            ...data.messages.map((m) => ({ role: m.role, content: m.content })),
          ],
          temperature: 0.7,
          max_tokens: 600,
        }),
      });

      if (!response.ok) {
        const err = await response.text();
        console.error("OpenAI API error:", response.status, err);
        throw new Error(`OpenAI API error: ${response.status}`);
      }

      const result = (await response.json()) as {
        choices: Array<{ message: { content: string } }>;
      };

      const reply = result.choices[0]?.message?.content ?? "I'm sorry, I couldn't process that. Please try again.";
      return { reply };
    }

    // ── Fallback mode: rule-based responses ──────────────────
    const lastMsg = data.messages[data.messages.length - 1];
    if (!lastMsg || lastMsg.role !== "user") {
      return { reply: "👋 Karibu! Welcome to Hasfu Food Empire! How can I help you?" };
    }

    const msg = lastMsg.content.toLowerCase().trim();

    // Detect language (simple heuristic)
    const swahiliWords = ["habari", "asante", "tafadhali", "nataka", "naomba", "chakula", "saa", "bei", "gharama", "wapi", "iko", "nini", "kuhifadhi", "meza", "kupeleka", "kutuma", "karibu", "mambo", "vipi", "sasa"];
    const isSwahili = swahiliWords.some((w) => msg.includes(w));

    // Greetings
    if (/^(hi|hello|hey|habari|mambo|vipi|sasa|good (morning|afternoon|evening)|jambo|karibu)/.test(msg)) {
      return {
        reply: isSwahili
          ? "👋 Habari! Karibu Hasfu Food Empire — mkahawa wa vyakula vya Kiswahili jijini Dar es Salaam. Nahudumu kwa furaha! Tafadhali niambie jinsi ninavyoweza kukusaidia leo."
          : "👋 Hello! Welcome to Hasfu Food Empire — authentic Swahili cuisine in Dar es Salaam. I'm happy to help! Please let me know what you'd like to know today.",
      };
    }

    // Menu
    if (/(menu|chakula|food|dishes|special|bei|price|cost|gharama|what.*(eat|have|serve|offer)|what.*available)/.test(msg)) {
      return {
        reply: isSwahili
          ? "Tuna menyu yenye zaidi ya vyakula 30! Imeainishwa kwa: 🍽️ **Vyaku vya Mpishi** (Mchuzi wa Samaki TZS 28,000, Pilau ya Nyama TZS 24,000, Biryani ya Kuku TZS 22,000, Pweza wa Nazi TZS 32,000, Steak ya Hasfu TZS 45,000, Lobster ya Nazi TZS 65,000, na mengine), 🍰 **Vitindamlo** (Mandazi ya Asali TZS 10,000, Chocolate Lava Cake TZS 15,000, Coconut Panna Cotta TZS 13,000, na mengine), na 🥤 **Vinywaji** (Dawa ya Pwani TZS 12,000, Passion Sunset TZS 10,000, Hasfu Signature Mojito TZS 14,000, na mengine). Ungependa maelezo zaidi kuhusu kitu gani?"
          : "We have a diverse menu of 30+ items! 🍽️ **Chef's Specials** (Mchuzi wa Samaki TZS 28,000, Pilau ya Nyama TZS 24,000, Biryani ya Kuku TZS 22,000, Pweza wa Nazi TZS 32,000, Steak ya Hasfu TZS 45,000, Lobster ya Nazi TZS 65,000, and more), 🍰 **Desserts** (Mandazi ya Asali TZS 10,000, Chocolate Lava Cake TZS 15,000, Coconut Panna Cotta TZS 13,000, and more), and 🥤 **Drinks** (Dawa ya Pwani TZS 12,000, Passion Sunset TZS 10,000, Hasfu Signature Mojito TZS 14,000, and more). Which category would you like to explore?",
      };
    }

    // Hours
    if (/(hours|open|close|time|saa|wakati|fungua|funga|when.*open|when.*close)/.test(msg)) {
      return {
        reply: isSwahili
          ? "Saa za kazi: **Jumatatu – Jumapili: 11:00 AM – 10:30 PM** (maagizo ya mwisho 10:00 PM). Tuko wazi kila siku!"
          : "Our hours are: **Monday – Sunday: 11:00 AM – 10:30 PM** (last orders at 10:00 PM). We're open every day!",
      };
    }

    // Location
    if (/(location|where|address|directions|find|wapi|iko|mahali|eneo|anwani|sehemu|pa)/.test(msg)) {
      return {
        reply: isSwahili
          ? "Tupo **Dar es Salaam, Tanzania**. Tupo katikati ya jiji — sehemu inayofaa kwa urahisi. Tafadhali pigia simu kwa maelekezo zaidi: +255 762 755 166."
          : "We're located in **Dar es Salaam, Tanzania**. We're centrally located for easy access. Please call us for detailed directions: +255 762 755 166.",
      };
    }

    // Contact
    if (/(contact|phone|number|whatsapp|call|text|simu|namba|piga|instagram|social)/.test(msg)) {
      return {
        reply: isSwahili
          ? "📞 **Simu & WhatsApp:** +255 762 755 166\n📸 **Instagram:** @hasfu_foodempire\n\nTupigie simu au tutumie ujumbe WhatsApp wakati wowote!"
          : "📞 **Phone & WhatsApp:** +255 762 755 166\n📸 **Instagram:** @hasfu_foodempire\n\nFeel free to call or message us on WhatsApp anytime!",
      };
    }

    // Reservation
    if (/(reservation|reserve|book|table|meza|hifadhi|weka|booking)/.test(msg)) {
      return {
        reply: isSwahili
          ? "Ningependa kukusaidia kuweka nafasi ya meza! Tafadhali nipe maelezo yafuatayo:\n\n1. **Jina lako kamili**\n2. **Namba yako ya simu**\n3. **Idadi ya wageni**\n4. **Tarehe unayotaka**\n5. **Muda unaotaka**\n\nNinaweza kukusanya haya yote na kisha nitathibitisha nafasi yako. Tafadhali anza kwa kuniambia jina lako kamili."
          : "I'd be happy to help you reserve a table! Please share the following details:\n\n1. **Your full name**\n2. **Your phone number**\n3. **Number of guests**\n4. **Preferred date**\n5. **Preferred time**\n\nI'll collect all of these and then confirm your reservation. Please start by telling me your full name.",
      };
    }

    // Delivery / online ordering
    if (/(delivery|deliver|online.*(order|buy)|order.*online|takeaway|take.*out|kupeleka|kutuma|agiza.*online)/.test(msg)) {
      return {
        reply: isSwahili
          ? "Samahani, hatutoi huduma ya kupeleka chakula wala kuagiza mtandaoni kwa sasa. Tunatoa huduma ya kula hapa mkahawani na kuweka nafasi ya meza. Je, ungependa kuweka nafasi ya meza?"
          : "I'm sorry, we don't offer delivery or online ordering at this time. We offer dine-in service and table reservations. Would you like to reserve a table instead?",
      };
    }

    // Thanks
    if (/(thank|thanks|asante|ahsante|shukrani)/.test(msg)) {
      return {
        reply: isSwahili
          ? "Asante sana! Karibu tena Hasfu Food Empire. Tuko hapa kukusaidia wakati wowote. 🍽️"
          : "You're welcome! Thank you for choosing Hasfu Food Empire. We're here to help anytime. 🍽️",
      };
    }

    // Default fallback
    return {
      reply: isSwahili
        ? "Asante kwa ujumbe wako! Nahudumu kwa kutumia mfumo rahisi kwa sasa. Ninaweza kukusaidia na: menyu, saa za kazi, eneo letu, mawasiliano, na kuweka nafasi ya meza. Tafadhali niambie unahitaji nini!"
        : "Thanks for your message! I'm running in demo mode right now. I can help with: our menu, hours, location, contact info, and table reservations. Please ask me about any of these! ✨\n\n💡 To unlock full AI capabilities with bilingual support, the team just needs to set the OPENAI_API_KEY.",
    };
  });

/* ── Quick-reply suggestions ──────────────────────────────────── */

const suggestions = [
  { label: "View the menu", text: "What's on the menu?" },
  { label: "Opening hours", text: "What are your opening hours?" },
  { label: "Reserve a table", text: "I'd like to reserve a table" },
  { label: "Location", text: "Where are you located?" },
];

/* ── Icons ─────────────────────────────────────────────────────── */

function SendIcon() {
  return (
    <svg className="h-5 w-5" fill="none" stroke="currentColor" strokeWidth={2} viewBox="0 0 24 24">
      <path strokeLinecap="round" strokeLinejoin="round" d="M6 12L3.269 3.126A59.768 59.768 0 0121.485 12 59.77 59.77 0 013.27 20.876L5.999 12zm0 0h7.5" />
    </svg>
  );
}

function BotIcon() {
  return (
    <svg className="h-5 w-5" fill="none" stroke="currentColor" strokeWidth={1.5} viewBox="0 0 24 24">
      <path strokeLinecap="round" strokeLinejoin="round" d="M8.625 12a.375.375 0 11-.75 0 .375.375 0 01.75 0zm0 0H8.25m4.125 0a.375.375 0 11-.75 0 .375.375 0 01.75 0zm0 0H12m4.125 0a.375.375 0 11-.75 0 .375.375 0 01.75 0zm0 0h-.375M21 12c0 4.556-4.03 8.25-9 8.25a9.764 9.764 0 01-2.555-.337A5.972 5.972 0 015.41 20.97a5.969 5.969 0 01-.474-.065 4.48 4.48 0 00.978-2.025c.09-.457-.133-.901-.467-1.226C3.93 16.178 3 14.189 3 12c0-4.556 4.03-8.25 9-8.25s9 3.694 9 8.25z" />
    </svg>
  );
}

/* ── Page component ───────────────────────────────────────────── */

export const Route = createFileRoute("/")({
  component: Home,
});

function Home() {
  const [messages, setMessages] = useState<ChatMessage[]>([
    {
      role: "assistant",
      content:
        "👋 Karibu! Welcome to Hasfu Food Empire — authentic Swahili cuisine in the heart of Dar es Salaam. How can I help you today?",
    },
  ]);
  const [input, setInput] = useState("");
  const [loading, setLoading] = useState(false);
  const [showSuggestions, setShowSuggestions] = useState(true);
  const chatEndRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    chatEndRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages]);

  // Auto-focus input on mount
  useEffect(() => {
    inputRef.current?.focus();
  }, []);

  async function sendMessage(text: string) {
    if (!text.trim() || loading) return;

    const userMessage: ChatMessage = { role: "user", content: text.trim() };
    const newMessages = [...messages, userMessage];
    setMessages(newMessages);
    setInput("");
    setShowSuggestions(false);
    setLoading(true);

    try {
      const result = await sendChatMessage({ data: { messages: newMessages } });
      setMessages([...newMessages, { role: "assistant", content: result.reply }]);
    } catch {
      setMessages([
        ...newMessages,
        {
          role: "assistant",
          content:
            "I'm sorry, I'm having trouble right now. Please try again in a moment, or call us directly at +255 762 755 166.",
        },
      ]);
    } finally {
      setLoading(false);
    }
  }

  function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    sendMessage(input);
  }

  function handleSuggestion(text: string) {
    sendMessage(text);
  }

  function handleKeyDown(e: React.KeyboardEvent) {
    if (e.key === "Enter" && !e.shiftKey) {
      e.preventDefault();
      sendMessage(input);
    }
  }

  return (
    <div className="flex h-dvh flex-col bg-[#1a1410]">
      {/* ── Header ─────────────────────────────────────────── */}
      <header className="shrink-0 border-b border-amber-900/30 bg-[#1e1814] px-4 py-3 shadow-lg shadow-black/20">
        <div className="mx-auto flex max-w-2xl items-center gap-3">
          {/* Logo circle */}
          <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-gradient-to-br from-amber-500 to-amber-700 text-white text-lg font-bold shadow-md shadow-amber-900/30">
            H
          </div>
          <div className="min-w-0 flex-1">
            <h1 className="truncate text-base font-semibold text-amber-100">
              Hasfu Food Empire
            </h1>
            <div className="flex items-center gap-1.5">
              <span className="inline-block h-1.5 w-1.5 rounded-full bg-emerald-400 shadow-sm shadow-emerald-400/50" />
              <span className="text-xs text-amber-600/80">Hasfu Assistant · Online</span>
            </div>
          </div>
          <div className="flex items-center gap-2">
            <span className="rounded-full bg-amber-500/15 px-3 py-1 text-[11px] font-medium text-amber-400 border border-amber-700/30">
              AI Receptionist
            </span>
          </div>
        </div>
      </header>

      {/* ── Messages ───────────────────────────────────────── */}
      <div className="flex-1 overflow-y-auto px-4 py-4">
        <div className="mx-auto flex max-w-2xl flex-col gap-4">
          {messages.map((msg, i) => (
            <div
              key={i}
              className={`flex gap-3 ${msg.role === "user" ? "flex-row-reverse" : ""}`}
            >
              {/* Avatar */}
              <div
                className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-full text-sm ${
                  msg.role === "assistant"
                    ? "bg-gradient-to-br from-amber-500 to-amber-700 text-white shadow-sm shadow-amber-900/30"
                    : "bg-[#2a221c] text-amber-300 border border-amber-800/30"
                }`}
              >
                {msg.role === "assistant" ? (
                  <BotIcon />
                ) : (
                  <span className="text-xs font-bold">U</span>
                )}
              </div>

              {/* Bubble */}
              <div
                className={`max-w-[80%] rounded-2xl px-4 py-3 text-sm leading-relaxed ${
                  msg.role === "assistant"
                    ? "bg-[#2a221c] text-stone-200 border border-amber-900/20 rounded-tl-sm"
                    : "bg-amber-600 text-white rounded-tr-sm shadow-sm shadow-amber-900/20"
                }`}
              >
                <p className="whitespace-pre-wrap">{msg.content}</p>
              </div>
            </div>
          ))}

          {/* Typing indicator */}
          {loading && (
            <div className="flex gap-3">
              <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-gradient-to-br from-amber-500 to-amber-700 text-white shadow-sm shadow-amber-900/30">
                <BotIcon />
              </div>
              <div className="rounded-2xl rounded-tl-sm bg-[#2a221c] border border-amber-900/20 px-5 py-3">
                <div className="flex gap-1.5">
                  <span className="inline-block h-2 w-2 animate-bounce rounded-full bg-amber-500/60 [animation-delay:0ms]" />
                  <span className="inline-block h-2 w-2 animate-bounce rounded-full bg-amber-500/60 [animation-delay:150ms]" />
                  <span className="inline-block h-2 w-2 animate-bounce rounded-full bg-amber-500/60 [animation-delay:300ms]" />
                </div>
              </div>
            </div>
          )}

          <div ref={chatEndRef} />
        </div>
      </div>

      {/* ── Quick suggestions ──────────────────────────────── */}
      {showSuggestions && messages.length === 1 && (
        <div className="shrink-0 border-t border-amber-900/20 px-4 py-3">
          <div className="mx-auto max-w-2xl">
            <p className="mb-2 text-xs font-medium uppercase tracking-wider text-amber-700/70">
              Quick questions
            </p>
            <div className="flex flex-wrap gap-2">
              {suggestions.map((s) => (
                <button
                  key={s.label}
                  onClick={() => handleSuggestion(s.text)}
                  className="rounded-full border border-amber-800/40 bg-[#2a221c] px-4 py-2 text-sm text-amber-300 transition-all hover:border-amber-600/60 hover:bg-amber-900/20 hover:text-amber-200 active:scale-95"
                >
                  {s.label}
                </button>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* ── Input ──────────────────────────────────────────── */}
      <form
        onSubmit={handleSubmit}
        className="shrink-0 border-t border-amber-900/30 bg-[#1e1814] px-4 py-3"
      >
        <div className="mx-auto flex max-w-2xl items-center gap-2">
          <input
            ref={inputRef}
            type="text"
            value={input}
            onChange={(e) => setInput(e.target.value)}
            onKeyDown={handleKeyDown}
            placeholder="Type your message..."
            disabled={loading}
            className="flex-1 rounded-xl border border-amber-800/40 bg-[#2a221c] px-4 py-3 text-sm text-stone-100 placeholder-stone-500 outline-none transition focus:border-amber-600 focus:ring-1 focus:ring-amber-600/50 disabled:opacity-50"
          />
          <button
            type="submit"
            disabled={loading || !input.trim()}
            className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-amber-600 text-white transition-all hover:bg-amber-500 active:scale-95 disabled:opacity-40 disabled:cursor-not-allowed"
            aria-label="Send message"
          >
            <SendIcon />
          </button>
        </div>
        <p className="mx-auto mt-2 max-w-2xl text-center text-[11px] text-stone-600">
          Hasfu Assistant · AI Receptionist for Hasfu Food Empire · Dar es Salaam, Tanzania
        </p>
      </form>
    </div>
  );
}
