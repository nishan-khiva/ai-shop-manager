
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
  ShoppingCart,
  TrendingUp,
  Warehouse,
  Loader2,
  AlertCircle,
  MessageSquare,
  Volume2,
  VolumeX,
} from "lucide-react";

import { sendAIMessage } from "../services/api";

const suggestions = [
  {
    icon: Package,
    title: "Check Stock",
    message: "Mere shop mein kis product ka stock kam hai?",
    color: "text-blue-600 bg-blue-50",
  },
  {
    icon: ShoppingCart,
    title: "Add Sale",
    message: "Mujhe ek product ki sale karni hai.",
    color: "text-green-600 bg-green-50",
  },
  {
    icon: TrendingUp,
    title: "Sales Report",
    message: "Aaj ki total sales kitni hui hain?",
    color: "text-purple-600 bg-purple-50",
  },
  {
    icon: Warehouse,
    title: "Add Stock",
    message: "Mujhe product ka stock add karna hai.",
    color: "text-orange-600 bg-orange-50",
  },
];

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

const AIChat = () => {
  const [messages, setMessages] = useState([initialMessage]);
  const [input, setInput] = useState("");
  const [loading, setLoading] = useState(false);
  const [copiedId, setCopiedId] = useState(null);
  const [pendingAction, setPendingAction] = useState(null);
  const [listening, setListening] = useState(false);
  const [voiceError, setVoiceError] = useState("");
  const [voiceLanguage, setVoiceLanguage] = useState("hi-IN");
  const [speakReplies, setSpeakReplies] = useState(true);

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

  const speakMessage = (content) => {
    if (!("speechSynthesis" in window)) {
      setVoiceError("Speech playback is not supported in this browser.");
      return;
    }

    window.speechSynthesis.cancel();
    const utterance = new SpeechSynthesisUtterance(content);
    utterance.lang = voiceLanguage;
    window.speechSynthesis.speak(utterance);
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

      const aiMessage = {
        id: Date.now() + 1,
        role: "assistant",
        content: getAIReply(data),
        intent:
          data?.intent ||
          data?.data?.intent ||
          data?.result?.intent ||
          null,
        time: new Date(),
      };

      setMessages((prev) => [...prev, aiMessage]);
      if (speakReplies) {
        speakMessage(aiMessage.content);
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

  return (
    <div className="flex h-[calc(100vh-9rem)] min-h-[550px] flex-col overflow-hidden rounded-2xl border border-gray-200 bg-white shadow-sm">

      {/* Chat Header */}
      <div className="flex items-center justify-between border-b border-gray-100 px-4 py-4 sm:px-6">

        <div className="flex items-center gap-3">
          <div className="relative rounded-xl bg-gradient-to-br from-blue-600 to-purple-600 p-3 text-white shadow-md">
            <Bot size={25} />
            <span className="absolute -right-1 -top-1 h-3 w-3 rounded-full border-2 border-white bg-green-500" />
          </div>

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
              Manage your shop using natural language.
              Ask questions, check inventory and manage sales.
            </p>

            {/* Suggestions */}
            <div className="mt-7 grid grid-cols-1 gap-3 sm:grid-cols-2">
              {suggestions.map((item) => {
                const Icon = item.icon;

                return (
                  <button
                    key={item.title}
                    onClick={() => handleSend(item.message)}
                    disabled={loading}
                    className="flex items-center gap-3 rounded-xl border border-gray-200 bg-white p-4 text-left transition hover:border-blue-300 hover:shadow-md disabled:opacity-50"
                  >
                    <div className={`rounded-xl p-2.5 ${item.color}`}>
                      <Icon size={20} />
                    </div>

                    <div>
                      <p className="text-sm font-semibold text-gray-800">
                        {item.title}
                      </p>
                      <p className="mt-1 text-xs text-gray-500">
                        Ask AI Assistant
                      </p>
                    </div>
                  </button>
                );
              })}
            </div>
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
            <div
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
                <Bot size={20} />
              )}
            </div>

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
                        onClick={() => speakMessage(message.content)}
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
            <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-gradient-to-br from-blue-600 to-purple-600 text-white">
              <Bot size={20} />
            </div>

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
          <p className="text-[11px] text-gray-400">
            <MessageSquare size={12} className="mr-1 inline" />
            {listening ? "Listening... Speak your shop request" : "Type or tap the mic to speak"}
          </p>

          <div className="flex items-center gap-2">
            <select
              value={voiceLanguage}
              onChange={(event) => setVoiceLanguage(event.target.value)}
              aria-label="Voice language"
              className="rounded-lg border border-gray-200 bg-white px-2 py-1 text-[11px] text-gray-500"
            >
              <option value="hi-IN">हिन्दी / Hinglish</option>
              <option value="en-IN">English</option>
            </select>
            <button
              type="button"
              onClick={() => setSpeakReplies((enabled) => !enabled)}
              aria-label={speakReplies ? "Turn off spoken replies" : "Turn on spoken replies"}
              title={speakReplies ? "Spoken replies on" : "Spoken replies off"}
              className={`rounded-lg p-1 transition ${
                speakReplies ? "text-blue-600" : "text-gray-400"
              }`}
            >
              {speakReplies ? <Volume2 size={16} /> : <VolumeX size={16} />}
            </button>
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
