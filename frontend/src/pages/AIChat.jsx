
import { useEffect, useRef, useState } from "react";
import {
  Bot,
  Send,
  User,
  Plus,
  Trash2,
  Copy,
  Check,
  Mic,
  MicOff,
  Package,
  TrendingUp,
  Warehouse,
  Loader2,
  AlertCircle,
  MessageSquare,
  ListFilter,
  Volume2,
  VolumeX,
} from "lucide-react";

import { sendAIMessage } from "../services/api";

const questionGroups = {
  en: [
    {
      icon: Package,
      title: "Products & categories",
      questions: [
        "Show my product list",
        "How many categories do I have?",
        "Show all product categories",
      ],
    },
    {
      icon: Warehouse,
      title: "Stock",
      questions: ["Show stock for all products"],
    },
    {
      icon: TrendingUp,
      title: "Sales",
      questions: [
        "How much did I sell today?",
        "Show this week's sales",
        "Show this month's sales",
        "Show this year's sales",
      ],
    },
  ],
  hi: [
    {
      icon: Package,
      title: "Products aur categories",
      questions: [
        "Meri product list dikhao",
        "Mere paas kitni categories hain?",
        "Saari product categories dikhao",
      ],
    },
    {
      icon: Warehouse,
      title: "Stock",
      questions: ["Saare products ka stock dikhao"],
    },
    {
      icon: TrendingUp,
      title: "Sales",
      questions: [
        "Aaj kitni sale hui?",
        "Is hafte ki sales dikhao",
        "Is mahine ki sales dikhao",
        "Is saal ki sales dikhao",
      ],
    },
  ],
};

const initialMessage = {
  id: 1,
  role: "assistant",
  content:
    "Namaste! 👋 Main aapka AI Shop Assistant hoon.\n\nMain aapki shop manage karne mein help kar sakta hoon. Aap mujhse Hindi ya English mein kuch bhi pooch sakte hain.\n\nAaj main aapki kya help kar sakta hoon?",
  time: new Date(),
};

const getAIReply = (data) => {
  // Support old and newer backend response structures
  return (
    data?.reply ||
    data?.data?.reply ||
    data?.result?.reply ||
    data?.result?.message ||
    data?.data?.message ||
    data?.message ||
    "Sorry, mujhe AI ka response nahi mila. Please dobara try karein."
  );
};

const prepareSpeech = (content) => {
  const cleaned = content
    .replace(/\[([^\]]+)\]\([^)]+\)/g, "$1")
    .replace(/```[\s\S]*?```/g, " ")
    .replace(/[`*_#>]/g, "")
    .replace(/₹\s?([\d,]+(?:\.\d+)?)/g, "$1 rupees")
    .replace(/[\u{1F300}-\u{1FAFF}\u{2600}-\u{27BF}]/gu, " ")
    .replace(/\s+/g, " ")
    .trim();

  const sentences = cleaned.match(/[^.!?।]+[.!?।]?/g) || [cleaned];
  const chunks = [];
  let chunk = "";

  sentences.forEach((sentence) => {
    const next = `${chunk} ${sentence}`.trim();
    if (next.length > 220 && chunk) {
      chunks.push(chunk);
      chunk = sentence.trim();
    } else {
      chunk = next;
    }
  });

  if (chunk) chunks.push(chunk);
  return chunks;
};

const getSpeechLanguage = (content) => {
  if (/[\u0900-\u097F]/.test(content)) return "hi-IN";
  if (/\b(namaste|namaskar|aap|aapka|aapki|hai|hain|mein|mujhe|aaj|ka|ki|ke|kar|karein|karo|bataiye|dikhao|becha|bech|bikri)\b/i.test(content)) {
    return "hi-IN";
  }
  return "en-IN";
};

const AIChat = () => {
  const [messages, setMessages] = useState([initialMessage]);
  const [input, setInput] = useState("");
  const [loading, setLoading] = useState(false);
  const [copiedId, setCopiedId] = useState(null);
  const [pendingAction, setPendingAction] = useState(null);
  const [listening, setListening] = useState(false);
  const [voiceError, setVoiceError] = useState("");
  const [voiceLanguage, setVoiceLanguage] = useState("hi-IN");
  const [availableVoices, setAvailableVoices] = useState([]);
  const [selectedVoiceURI, setSelectedVoiceURI] = useState("");
  const [speakReplies, setSpeakReplies] = useState(true);
  const [speaking, setSpeaking] = useState(false);
  const [showQuestions, setShowQuestions] = useState(true);

  const bottomRef = useRef(null);
  const inputRef = useRef(null);
  const recognitionRef = useRef(null);

  // Auto scroll when messages update
  useEffect(() => {
    bottomRef.current?.scrollIntoView({
      behavior: "smooth",
    });
  }, [messages, loading]);

  useEffect(() => () => {
    recognitionRef.current?.stop();
    window.speechSynthesis?.cancel();
  }, []);

  useEffect(() => {
    if (!("speechSynthesis" in window)) return undefined;

    const updateVoices = () => setAvailableVoices(window.speechSynthesis.getVoices());
    updateVoices();
    window.speechSynthesis.addEventListener("voiceschanged", updateVoices);

    return () => window.speechSynthesis.removeEventListener("voiceschanged", updateVoices);
  }, []);

  const speakMessage = (content) => {
    if (!("speechSynthesis" in window)) {
      setVoiceError("Speech playback is not supported in this browser.");
      return;
    }

    window.speechSynthesis.cancel();
    const speechLanguage = getSpeechLanguage(content);
    const selectedVoice = availableVoices.find((voice) => voice.voiceURI === selectedVoiceURI);
    const matchingVoices = availableVoices.filter((voice) =>
      voice.lang.toLowerCase().startsWith(speechLanguage.slice(0, 2).toLowerCase()),
    );
    const voice = selectedVoice || matchingVoices.find((candidate) =>
      /natural|neural|google|microsoft|online/i.test(candidate.name),
    ) || matchingVoices[0];
    const chunks = prepareSpeech(content);

    if (!chunks.length) return;

    chunks.forEach((chunk, index) => {
      const utterance = new SpeechSynthesisUtterance(chunk);
      utterance.lang = voice?.lang || speechLanguage;
      if (voice) utterance.voice = voice;
      utterance.rate = 1;
      utterance.pitch = 1;
      utterance.onstart = () => setSpeaking(true);
      utterance.onend = () => {
        if (index === chunks.length - 1) setSpeaking(false);
      };
      utterance.onerror = () => setSpeaking(false);
      window.speechSynthesis.speak(utterance);
    });
  };

  const handleSpeechToggle = () => {
    if (!("speechSynthesis" in window)) {
      setVoiceError("Speech playback is not supported in this browser.");
      return;
    }

    if (speaking || window.speechSynthesis.speaking) {
      window.speechSynthesis.cancel();
      setSpeaking(false);
      return;
    }

    setSpeakReplies((enabled) => !enabled);
  };

  const handleVoiceInput = () => {
    const SpeechRecognition =
      window.SpeechRecognition || window.webkitSpeechRecognition;

    if (!SpeechRecognition) {
      setVoiceError("Voice input is not supported. Please use Chrome or type your message.");
      return;
    }

    if (listening) {
      recognitionRef.current?.stop();
      setListening(false);
      return;
    }

    setVoiceError("");
    const recognition = new SpeechRecognition();
    recognition.lang = voiceLanguage;
    recognition.continuous = false;
    recognition.interimResults = false;
    recognition.maxAlternatives = 1;
    recognition.onresult = (event) => {
      const transcript = event.results[0]?.[0]?.transcript?.trim();
      if (transcript) {
        setInput(transcript);
        handleSend(transcript);
      }
    };
    recognition.onerror = (event) => {
      if (event.error !== "aborted") {
        setVoiceError(
          event.error === "not-allowed"
            ? "Microphone permission denied. Allow microphone access and try again."
            : "Could not recognize speech. Please try again or type your message.",
        );
      }
    };
    recognition.onend = () => setListening(false);
    recognitionRef.current = recognition;

    try {
      recognition.start();
      setListening(true);
    } catch (error) {
      console.error("Voice input error:", error);
      setVoiceError("Could not start the microphone. Please try again.");
      setListening(false);
    }
  };

  // Send message to backend
  const handleSend = async (text = input) => {
    const message = text.trim();

    if (!message || loading) return;

    setShowQuestions(false);
    const userMessage = {
      id: Date.now(),
      role: "user",
      content: message,
      time: new Date(),
    };

    setMessages((prev) => [...prev, userMessage]);
    setInput("");
    setLoading(true);

    try {
      const history = messages
        .filter((item) => item.role === "user" || item.role === "assistant")
        .map(({ role, content }) => ({ role, content }));
      const data = await sendAIMessage(message, history, pendingAction);

      if (data?.success === false) {
        throw new Error(data.message || "AI request failed");
      }

      setPendingAction(data?.pendingAction || null);

      const intent =
        data?.intent ||
        data?.data?.intent ||
        data?.result?.intent ||
        null;
      const result = data?.result || data?.data?.result || null;
      const reply = getAIReply(data);
      const products =
        intent === "LIST_PRODUCTS" && Array.isArray(result?.products)
          ? result.products
          : null;
      const categories =
        intent === "LIST_CATEGORIES" && Array.isArray(result?.categories)
          ? result.categories
          : null;
      const sales =
        intent === "CHECK_SALES" && Array.isArray(result?.sales)
          ? result.sales
          : null;
      const stockItems =
        intent === "CHECK_STOCK" &&
        result?.action === "STOCK_LISTED" &&
        Array.isArray(result?.products)
          ? result.products
          : null;
      const language =
        data?.language ||
        (/\b(?:mujhe|aaj|hai|hain|dikhao|batao|mere|mera|meri)\b/i.test(message)
          ? "hi"
          : "en");
      const speechContent = products?.length
        ? `${reply} ${products
            .map((product) =>
              `${product.name}, ${language === "en" ? "price" : "daam"} ₹${product.price}, stock ${product.stock} ${product.unit}`,
            )
            .join(". ")}`
        : sales?.length
          ? `${reply} ${sales
              .map((sale) =>
                `${sale.productName}, ${sale.quantity} items, total ₹${sale.totalAmount}`,
              )
              .join(". ")}`
        : stockItems?.length
          ? `${reply} ${stockItems
              .map((product) => `${product.name}, stock ${product.stock} ${product.unit}`)
              .join(". ")}`
        : reply;

      const aiMessage = {
        id: Date.now() + 1,
        role: "assistant",
        content: reply,
        speechContent,
        products,
        categories,
        sales,
        stockItems,
        salesTruncated: result?.truncated || false,
        language,
        intent,
        time: new Date(),
      };

      setMessages((prev) => [...prev, aiMessage]);
      if (speakReplies) {
        speakMessage(aiMessage.speechContent);
      }
    } catch (error) {
      console.error("AI Chat Error:", error);

      const errorMessage = {
        id: Date.now() + 1,
        role: "error",
        content:
          error.response?.data?.message ||
          error.message ||
          "Server se connection nahi ho paya. Please backend check karein.",
        time: new Date(),
      };

      setMessages((prev) => [...prev, errorMessage]);
    } finally {
      setLoading(false);
      inputRef.current?.focus();
    }
  };

  // Clear chat
  const handleClearChat = () => {
    if (loading) return;

    setPendingAction(null);
    setMessages([
      {
        ...initialMessage,
        id: Date.now(),
        time: new Date(),
      },
    ]);
  };

  // Copy AI response
  const handleCopy = async (message) => {
    try {
      await navigator.clipboard.writeText(message.content);
      setCopiedId(message.id);

      setTimeout(() => setCopiedId(null), 1500);
    } catch (error) {
      console.error("Copy failed:", error);
    }
  };

  const formatTime = (date) => {
    return new Date(date).toLocaleTimeString("en-IN", {
      hour: "2-digit",
      minute: "2-digit",
    });
  };

  const handleKeyDown = (e) => {
    if (e.key === "Enter" && !e.shiftKey) {
      e.preventDefault();
      handleSend();
    }
  };

  const handleQuestionSelect = (question) => {
    setShowQuestions(false);
    handleSend(question);
  };

  const selectedQuestionGroups =
    questionGroups[voiceLanguage === "en-IN" ? "en" : "hi"];

  return (
    <div className="flex h-[calc(100vh-9rem)] min-h-[550px] flex-col overflow-hidden rounded-2xl border border-gray-200 bg-white shadow-sm">

      {/* Chat Header */}
      <div className="flex items-center justify-between border-b border-gray-100 px-4 py-4 sm:px-6">

        <div className="flex items-center gap-3">
          {/* <div className="relative rounded-xl bg-gradient-to-br from-blue-600 to-purple-600 p-3 text-white shadow-md">
            <Bot size={25} />
            <span className="absolute -right-1 -top-1 h-3 w-3 rounded-full border-2 border-white bg-green-500" />
          </div> */}

          <div>
            <h1 className="flex items-center gap-2 text-base font-bold text-gray-800 sm:text-lg">
              AI Shop Assistant
            </h1>

            <p className="flex items-center gap-1.5 text-xs text-gray-500">
              <span className="h-2 w-2 rounded-full bg-green-500" />
              AI Assistant
            </p>
          </div>
        </div>

        <button
          onClick={handleClearChat}
          disabled={loading}
          className="flex items-center gap-2 rounded-xl border border-gray-200 px-3 py-2 text-sm font-medium text-gray-600 transition hover:bg-red-50 hover:text-red-600 disabled:opacity-50"
        >
          <Trash2 size={17} />
          <span className="hidden sm:inline">Clear Chat</span>
        </button>
      </div>

      {/* Messages Area */}
      <div className="flex-1 space-y-6 overflow-y-auto bg-gray-50/70 p-4 sm:p-6">

        {/* Welcome Section */}
        {messages.length === 1 && (
          <div className="mx-auto mb-8 max-w-xl pt-4 text-center">

         

            <h2 className="text-xl font-bold text-gray-800 sm:text-2xl">
              Your Smart Shop Assistant
            </h2>

            <p className="mx-auto mt-2 max-w-md text-sm leading-6 text-gray-500">
              Choose a ready-made shop question below, or type your own in Hindi or English.
            </p>
          </div>
        )}

        {/* Chat Messages */}
        {messages.map((message) => (
          <div
            key={message.id}
            className={`flex gap-3 ${
              message.role === "user"
                ? "flex-row-reverse"
                : "flex-row"
            }`}
          >
            {/* Avatar */}
            {/* <div
              className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-xl ${
                message.role === "user"
                  ? "bg-blue-600 text-white"
                  : message.role === "error"
                  ? "bg-red-100 text-red-600"
                  : "bg-gradient-to-br from-blue-600 to-purple-600 text-white"
              }`}
            >
              {message.role === "user" ? (
                <User size={19} />
              ) : message.role === "error" ? (
                <AlertCircle size={19} />
              ) : (
                // <Bot size={20} /> 
                <></>
              )}
            </div> */}

            {/* Message Content */}
            <div
              className={`max-w-[85%] sm:max-w-[75%] ${
                message.role === "user" ? "items-end" : "items-start"
              } flex flex-col`}
            >
              <div
                className={`rounded-2xl px-4 py-3 shadow-sm ${
                  message.role === "user"
                    ? "rounded-tr-sm bg-blue-600 text-white"
                    : message.role === "error"
                    ? "rounded-tl-sm border border-red-200 bg-red-50 text-red-700"
                    : "rounded-tl-sm border border-gray-100 bg-white text-gray-700"
                }`}
              >
                <p className="whitespace-pre-wrap text-sm leading-7">
                  {message.content}
                </p>
                {message.products?.length > 0 && (
                  <ol className="mt-3 space-y-2">
                    {message.products.map((product, index) => (
                      <li
                        key={`${product.name}-${index}`}
                        className="rounded-xl border border-gray-100 bg-gray-50 px-3 py-2.5"
                      >
                        <div className="flex items-start justify-between gap-4">
                          <span className="font-semibold text-gray-800">
                            {index + 1}. {product.name}
                          </span>
                          <span className="shrink-0 font-semibold text-blue-700">
                            ₹{product.price}
                          </span>
                        </div>
                        <div className="mt-1 flex flex-wrap gap-x-4 gap-y-1 text-xs text-gray-500">
                          <span>
                            {message.language === "en" ? "Category" : "श्रेणी"}: {product.category || "General"}
                          </span>
                          <span>
                            {message.language === "en" ? "In stock" : "मौजूदा स्टॉक"}: {product.stock} {product.unit}
                          </span>
                        </div>
                      </li>
                    ))}
                  </ol>
                )}
                {message.categories?.length > 0 && (
                  <ul className="mt-3 flex flex-wrap gap-2">
                    {message.categories.map((category) => (
                      <li
                        key={category}
                        className="rounded-full border border-blue-100 bg-blue-50 px-3 py-1.5 text-sm font-medium text-blue-800"
                      >
                        {category}
                      </li>
                    ))}
                  </ul>
                )}
                {message.stockItems?.length > 0 && (
                  <ul className="mt-3 space-y-2">
                    {message.stockItems.map((product) => (
                      <li
                        key={product.name}
                        className="flex items-center justify-between gap-4 rounded-xl border border-gray-100 bg-gray-50 px-3 py-2.5"
                      >
                        <span className="font-medium text-gray-800">{product.name}</span>
                        <span className="shrink-0 text-sm font-semibold text-blue-700">
                          {message.language === "en" ? "Stock" : "Maujooda stock"}: {product.stock} {product.unit}
                        </span>
                      </li>
                    ))}
                  </ul>
                )}
                {message.sales?.length > 0 && (
                  <ol className="mt-3 space-y-2">
                    {message.sales.map((sale, index) => (
                      <li
                        key={`${sale.soldAt}-${index}`}
                        className="rounded-xl border border-gray-100 bg-gray-50 px-3 py-2.5"
                      >
                        <div className="flex items-start justify-between gap-4">
                          <span className="font-semibold text-gray-800">
                            {sale.productName}
                          </span>
                          <span className="shrink-0 font-semibold text-blue-700">
                            ₹{sale.totalAmount}
                          </span>
                        </div>
                        <div className="mt-1 flex flex-wrap gap-x-4 gap-y-1 text-xs text-gray-500">
                          <span>
                            {message.language === "en" ? "Quantity" : "मात्रा"}: {sale.quantity}
                          </span>
                          <span>
                            {message.language === "en" ? "Payment" : "भुगतान"}: {sale.paymentMethod}
                          </span>
                          <span>
                            {sale.soldAt
                              ? new Date(sale.soldAt).toLocaleString(
                                  message.language === "en" ? "en-IN" : "hi-IN",
                                  { dateStyle: "medium", timeStyle: "short" },
                                )
                              : ""}
                          </span>
                        </div>
                      </li>
                    ))}
                    {message.salesTruncated && (
                      <li className="text-xs text-gray-500">
                        {message.language === "en"
                          ? "Showing the latest 50 sales."
                          : "Nayi 50 sales dikhayi ja rahi hain."}
                      </li>
                    )}
                  </ol>
                )}
              </div>

              {/* Intent Label */}
              {message.intent && (
                <span className="mt-2 rounded-full bg-purple-100 px-3 py-1 text-xs font-semibold text-purple-700">
                  Intent: {message.intent}
                </span>
              )}

              {/* Message Footer */}
              <div className="mt-1.5 flex items-center gap-2 px-1">
                <span className="text-[11px] text-gray-400">
                  {formatTime(message.time)}
                </span>

                {message.role === "assistant" && (
                    <>
                      <button
                        onClick={() => speakMessage(message.speechContent || message.content)}
                        className="text-gray-400 transition hover:text-blue-600"
                        title="Speak response"
                        aria-label="Speak response"
                      >
                        <Volume2 size={14} />
                      </button>
                      <button
                        onClick={() => handleCopy(message)}
                        className="text-gray-400 transition hover:text-blue-600"
                        title="Copy response"
                        aria-label="Copy response"
                      >
                        {copiedId === message.id ? (
                          <Check size={14} />
                        ) : (
                          <Copy size={14} />
                        )}
                      </button>
                    </>
                )}
              </div>
            </div>
          </div>
        ))}

        {/* Typing Indicator */}
        {loading && (
          <div className="flex items-start gap-3">
            {/* <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-gradient-to-br from-blue-600 to-purple-600 text-white">
              <Bot size={20} />
            </div> */}

            <div className="flex items-center gap-2 rounded-2xl rounded-tl-sm border border-gray-100 bg-white px-5 py-4 shadow-sm">
              <span className="h-2 w-2 animate-bounce rounded-full bg-blue-500" />
              <span className="h-2 w-2 animate-bounce rounded-full bg-blue-500 [animation-delay:150ms]" />
              <span className="h-2 w-2 animate-bounce rounded-full bg-blue-500 [animation-delay:300ms]" />
              <span className="ml-2 text-xs text-gray-400">
                AI is thinking...
              </span>
            </div>
          </div>
        )}

        <div ref={bottomRef} />
      </div>

      {/* Input Area */}
      <div className="border-t border-gray-100 bg-white p-4 sm:p-5">
        {(showQuestions || messages.length === 1) && (
          <section className="mb-3 rounded-xl border border-blue-100 bg-blue-50/60 p-3 sm:p-4">
            <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
              <div>
                <h2 className="text-sm font-semibold text-gray-800">
                  {voiceLanguage === "en-IN" ? "Choose a shop question" : "Shop se juda sawal chunein"}
                </h2>
                <p className="text-xs text-gray-500">
                  {voiceLanguage === "en-IN"
                    ? "Select a question to ask the assistant."
                    : "Assistant se poochne ke liye sawal select karein."}
                </p>
              </div>
            </div>
            <div className="grid gap-3 sm:grid-cols-3">
              {selectedQuestionGroups.map((group) => {
                const Icon = group.icon;
                return (
                  <div key={group.title} className="min-w-0">
                    <h3 className="mb-2 flex items-center gap-1.5 text-xs font-semibold text-gray-600">
                      <Icon size={14} />
                      {group.title}
                    </h3>
                    <div className="flex flex-col gap-1.5">
                      {group.questions.map((question) => (
                        <button
                          key={question}
                          type="button"
                          onClick={() => handleQuestionSelect(question)}
                          disabled={loading}
                          className="rounded-lg border border-white bg-white px-2.5 py-2 text-left text-xs text-gray-700 shadow-sm transition hover:border-blue-300 hover:text-blue-700 disabled:opacity-50"
                        >
                          {question}
                        </button>
                      ))}
                    </div>
                  </div>
                );
              })}
            </div>
          </section>
        )}

        <form
          onSubmit={(e) => {
            e.preventDefault();
            handleSend();
          }}
          className="flex items-end gap-2 rounded-2xl border border-gray-200 bg-gray-50 p-2 transition focus-within:border-blue-400 focus-within:ring-2 focus-within:ring-blue-100"
        >
          <button
            type="button"
            onClick={handleClearChat}
            disabled={loading}
            title="New conversation"
            className="mb-1 rounded-xl p-2 text-gray-400 transition hover:bg-white hover:text-blue-600 disabled:opacity-50"
          >
            <Plus size={21} />
          </button>

          <textarea
            ref={inputRef}
            value={input}
            onChange={(e) => setInput(e.target.value)}
            onKeyDown={handleKeyDown}
            placeholder="Ask anything about your shop..."
            rows={1}
            disabled={loading}
            className="max-h-32 min-h-11 flex-1 resize-none bg-transparent px-2 py-3 text-sm text-gray-700 outline-none placeholder:text-gray-400 disabled:opacity-50"
          />

          <button
            type="button"
            onClick={handleVoiceInput}
            disabled={loading}
            title={listening ? "Stop listening" : "Speak to your assistant"}
            aria-label={listening ? "Stop listening" : "Speak to your assistant"}
            className={`mb-1 flex h-10 w-10 shrink-0 items-center justify-center rounded-xl transition disabled:cursor-not-allowed disabled:opacity-50 ${
              listening
                ? "animate-pulse bg-red-100 text-red-600"
                : "bg-white text-gray-500 hover:bg-blue-50 hover:text-blue-600"
            }`}
          >
            {listening ? <MicOff size={19} /> : <Mic size={19} />}
          </button>

          <button
            type="submit"
            disabled={!input.trim() || loading}
            className="mb-1 flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-blue-600 text-white shadow-md transition hover:bg-blue-700 disabled:cursor-not-allowed disabled:bg-gray-300"
          >
            {loading ? (
              <Loader2 size={19} className="animate-spin" />
            ) : (
              <Send size={19} />
            )}
          </button>
        </form>

        <div className="mt-3 flex items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            {messages.length > 1 && (
              <button
                type="button"
                onClick={() => setShowQuestions((shown) => !shown)}
                aria-expanded={showQuestions}
                className="flex items-center gap-1 rounded-lg px-1.5 py-1 text-[11px] font-medium text-blue-600 transition hover:bg-blue-50"
              >
                <ListFilter size={13} />
                {showQuestions ? "Hide questions" : "Shop questions"}
              </button>
            )}
            <p className="text-[11px] text-gray-400">
              <MessageSquare size={12} className="mr-1 inline" />
              {listening ? "Listening... Speak your shop request" : "Type or tap the mic to speak"}
            </p>
          </div>

          <div className="flex items-center gap-2">
            <div
              role="group"
              aria-label="Question and voice language"
              className="flex rounded-lg border border-gray-200 bg-white p-0.5"
            >
              <button
                type="button"
                onClick={() => setVoiceLanguage("en-IN")}
                aria-pressed={voiceLanguage === "en-IN"}
                className={`rounded-md px-2 py-1 text-[11px] transition ${
                  voiceLanguage === "en-IN" ? "bg-blue-50 font-semibold text-blue-700" : "text-gray-500"
                }`}
              >
                English
              </button>
              <button
                type="button"
                onClick={() => setVoiceLanguage("hi-IN")}
                aria-pressed={voiceLanguage === "hi-IN"}
                className={`rounded-md px-2 py-1 text-[11px] transition ${
                  voiceLanguage === "hi-IN" ? "bg-blue-50 font-semibold text-blue-700" : "text-gray-500"
                }`}
              >
                हिन्दी
              </button>
            </div>
            <button
              type="button"
              onClick={handleSpeechToggle}
              aria-label={speaking ? "Stop speaking" : speakReplies ? "Turn off spoken replies" : "Turn on spoken replies"}
              title={speaking ? "Stop speaking" : speakReplies ? "Spoken replies on" : "Spoken replies off"}
              className={`rounded-lg p-1 transition ${
                speaking ? "text-red-600" : speakReplies ? "text-blue-600" : "text-gray-400"
              }`}
            >
              {speaking ? <VolumeX size={16} /> : speakReplies ? <Volume2 size={16} /> : <VolumeX size={16} />}
            </button>
            <select
              value={selectedVoiceURI}
              onChange={(event) => setSelectedVoiceURI(event.target.value)}
              aria-label="Reply voice"
              className="max-w-32 rounded-lg border border-gray-200 bg-white px-2 py-1 text-[11px] text-gray-500"
            >
              <option value="">Auto voice</option>
              {availableVoices.map((voice) => (
                <option key={voice.voiceURI} value={voice.voiceURI}>
                  {voice.name} ({voice.lang})
                </option>
              ))}
            </select>
          </div>
        </div>
        {voiceError && (
          <p role="status" className="mt-2 text-xs text-red-600">
            {voiceError}
          </p>
        )}
      </div>
    </div>
  );
};

export default AIChat;
