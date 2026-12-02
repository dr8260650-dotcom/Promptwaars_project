import React, { useEffect, useRef, useState } from 'react';
import { Loader2, MessageSquare, Send, Sparkles, Trash2 } from 'lucide-react';
import { useCareerData } from '../context/CareerDataContext';
import { apiRequest } from '../lib/apiClient';
import { useToast } from '../components/Toast';

const QUICK_PROMPTS = [
  'Review my current skills and suggest 3 high-impact resume bullet templates.',
  'Run a mock technical & behavioral interview for a Software Engineering Intern role.',
  'Draft a concise cold outreach message to a hiring manager for an internship.',
  'How should I prioritize projects vs DSA over the next 8 weeks?',
];

export function AssistantPage() {
  const { profile, chatMessages, addChatMessage, clearChatHistory } = useCareerData();
  const { showToast } = useToast();

  const [input, setInput] = useState('');
  const [sending, setSending] = useState(false);
  const bottomRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [chatMessages.length, sending]);

  const sendMessage = async (textToSend?: string) => {
    const text = (textToSend ?? input).trim();
    if (!text || sending) return;
    setInput('');
    setSending(true);

    try {
      await addChatMessage('user', text);

      const historyPayload = chatMessages.slice(-12).map((m) => ({
        role: m.role,
        content: m.content,
      }));

      const res = await apiRequest<{ reply: string }>('/api/chat', {
        method: 'POST',
        body: {
          message: text,
          history: historyPayload,
          profileContext: profile
            ? {
                fullName: profile.fullName,
                degree: profile.degree,
                skills: profile.skills,
                targetRoles: profile.targetRoles,
              }
            : undefined,
        },
      });

      await addChatMessage('assistant', res.reply);
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Unable to send message.', 'error');
    } finally {
      setSending(false);
    }
  };

  return (
    <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl flex flex-col h-[calc(100vh-10rem)] min-h-[520px]">
      {/* Header */}
      <div className="px-6 py-4 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between gap-4">
        <div className="flex items-center gap-3">
          <div className="w-9 h-9 rounded-lg bg-indigo-50 dark:bg-indigo-950/70 text-indigo-600 dark:text-indigo-400 flex items-center justify-center">
            <Sparkles className="w-4 h-4" />
          </div>
          <div>
            <h2 className="text-base font-bold text-slate-900 dark:text-white">AI Career Assistant</h2>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Resume feedback, mock interviews, and personalized advice saved to your history
            </p>
          </div>
        </div>

        {chatMessages.length > 0 && (
          <button
            type="button"
            onClick={async () => {
              await clearChatHistory();
              showToast('Chat history cleared.', 'info');
            }}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium text-slate-600 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800"
          >
            <Trash2 className="w-3.5 h-3.5" />
            Clear History
          </button>
        )}
      </div>

      {/* Messages Area */}
      <div className="flex-1 overflow-y-auto p-6 space-y-4">
        {chatMessages.length === 0 ? (
          <div className="h-full flex flex-col items-center justify-center text-center space-y-6 max-w-xl mx-auto">
            <div className="space-y-2">
              <MessageSquare className="w-9 h-9 text-indigo-500 mx-auto" />
              <h3 className="text-lg font-bold text-slate-900 dark:text-white">
                Ask anything about your career path
              </h3>
              <p className="text-sm text-slate-500 dark:text-slate-400">
                Your assistant uses your saved skills and target roles to give specific, actionable guidance.
              </p>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 w-full text-left">
              {QUICK_PROMPTS.map((prompt) => (
                <button
                  key={prompt}
                  type="button"
                  onClick={() => void sendMessage(prompt)}
                  className="p-3.5 rounded-lg border border-slate-200 dark:border-slate-800 hover:border-indigo-400 dark:hover:border-indigo-600 text-xs font-medium text-slate-700 dark:text-slate-300 transition-colors"
                >
                  {prompt}
                </button>
              ))}
            </div>
          </div>
        ) : (
          chatMessages.map((msg) => (
            <div
              key={msg.id}
              className={`flex ${msg.role === 'user' ? 'justify-end' : 'justify-start'}`}
            >
              <div
                className={`max-w-[85%] sm:max-w-[75%] rounded-xl px-4 py-3 text-sm leading-relaxed whitespace-pre-wrap ${
                  msg.role === 'user'
                    ? 'bg-indigo-600 text-white'
                    : 'bg-slate-100 dark:bg-slate-800 text-slate-900 dark:text-slate-100'
                }`}
              >
                {msg.content}
              </div>
            </div>
          ))
        )}

        {sending && (
          <div className="flex justify-start">
            <div className="bg-slate-100 dark:bg-slate-800 rounded-xl px-4 py-3 text-sm text-slate-500 inline-flex items-center gap-2">
              <Loader2 className="w-4 h-4 animate-spin text-indigo-600" />
              Thinking...
            </div>
          </div>
        )}
        <div ref={bottomRef} />
      </div>

      {/* Input Composer */}
      <form
        onSubmit={(e) => {
          e.preventDefault();
          void sendMessage();
        }}
        className="p-4 border-t border-slate-200 dark:border-slate-800 flex items-center gap-3"
      >
        <input
          type="text"
          value={input}
          onChange={(e) => setInput(e.target.value)}
          placeholder="Ask for resume tips, interview prep, or career advice..."
          className="flex-1 px-4 py-2.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500"
        />
        <button
          type="submit"
          disabled={!input.trim() || sending}
          className="inline-flex items-center gap-2 px-4 py-2.5 rounded-lg text-sm font-semibold text-white bg-indigo-600 hover:bg-indigo-700 disabled:opacity-50 transition-colors"
        >
          <Send className="w-4 h-4" />
          <span className="hidden sm:inline">Send</span>
        </button>
      </form>
    </div>
  );
}
