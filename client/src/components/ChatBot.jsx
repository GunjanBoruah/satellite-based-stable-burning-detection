import { useState, useEffect, useRef } from 'react'
import { Bot, X, Send, Sparkles, MessageSquare, RotateCcw, ChevronDown, Flame, ShieldAlert, Cpu, ArrowUpRight } from 'lucide-react'
import { chatApi } from '../services/api'

export default function ChatBot() {
  const [isOpen, setIsOpen] = useState(false)
  const [isMinimized, setIsMinimized] = useState(false)
  const [messages, setMessages] = useState([
    {
      id: 'welcome',
      sender: 'bot',
      text: `**Welcome to AeroBot AI!** 🛰️\n\nI am your **Satellite & Environmental Intelligence Assistant**. I can help you with:\n• Real-time fire hotspots & district alerts\n• NASA VIIRS & MODIS satellite overpasses\n• Farmer CRM subsidies (50%–80%)\n• Regional AQI & smoke drift forecasts\n\nHow can I help you today?`,
      timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
      suggestions: [
        '🔥 Active fire hotspots today',
        '🌾 CRM machinery subsidies',
        '🛰️ Satellite pass times',
        '💨 Regional AQI & smoke'
      ]
    }
  ])
  const [input, setInput] = useState('')
  const [loading, setLoading] = useState(false)
  const messagesEndRef = useRef(null)
  const inputRef = useRef(null)

  useEffect(() => {
    if (isOpen && !isMinimized) {
      messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' })
      inputRef.current?.focus()
    }
  }, [messages, isOpen, isMinimized])

  async function handleSend(textToSend) {
    const query = (textToSend || input).trim()
    if (!query || loading) return

    const userMsg = {
      id: Date.now() + '-user',
      sender: 'user',
      text: query,
      timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })
    }

    setMessages(prev => [...prev, userMsg])
    setInput('')
    setLoading(true)

    try {
      const response = await chatApi.sendMessage(query, messages.slice(-4))
      const botMsg = {
        id: Date.now() + '-bot',
        sender: 'bot',
        text: response.reply,
        timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
        suggestions: response.suggestions || []
      }
      setMessages(prev => [...prev, botMsg])
    } catch (err) {
      const errorMsg = {
        id: Date.now() + '-bot',
        sender: 'bot',
        text: 'Sorry, I encountered an issue connecting to the intelligence server. Please try again.',
        timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
        suggestions: ['Show active fire hotspots', 'CRM machinery subsidies']
      }
      setMessages(prev => [...prev, errorMsg])
    } finally {
      setLoading(false)
    }
  }

  function handleReset() {
    setMessages([
      {
        id: 'welcome-reset',
        sender: 'bot',
        text: `**Conversation reset.** 🛰️\n\nAsk me anything about satellite fire tracking, crop residue management, farmer subsidies, or air quality!`,
        timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
        suggestions: [
          '🔥 Active fire hotspots today',
          '🌾 CRM machinery subsidies',
          '🛰️ Satellite pass times',
          '💨 Regional AQI & smoke'
        ]
      }
    ])
  }

  // Helper to format simple markdown-like syntax (*, **, \n, •)
  function renderFormattedText(text) {
    const lines = text.split('\n')
    return lines.map((line, idx) => {
      if (!line.trim()) return <div key={idx} className="chat-spacer" />
      // Bold replacement
      const parts = line.split(/(\*\*.*?\*\*)/g)
      const formattedLine = parts.map((part, pIdx) => {
        if (part.startsWith('**') && part.endsWith('**')) {
          return <strong key={pIdx} className="font-semibold text-slate-900 dark:text-white">{part.slice(2, -2)}</strong>
        }
        return part
      })
      if (line.startsWith('• ') || line.startsWith('- ')) {
        return (
          <div key={idx} className="chat-bullet-line">
            <span className="bullet-dot">•</span>
            <span>{formattedLine}</span>
          </div>
        )
      }
      return <p key={idx} className="chat-line">{formattedLine}</p>
    })
  }

  return (
    <div className="chatbot-root">
      {/* Floating launcher trigger */}
      {!isOpen && (
        <button
          className="chatbot-launcher group"
          onClick={() => { setIsOpen(true); setIsMinimized(false); }}
          aria-label="Open AI Satellite Assistant"
          title="Ask AeroBot AI"
        >
          <span className="chatbot-launcher-glow" />
          <div className="chatbot-launcher-inner">
            <Bot size={22} className="chatbot-icon" />
            <span className="chatbot-launcher-label">Ask AeroBot</span>
          </div>
          <span className="chatbot-online-dot" />
        </button>
      )}

      {/* Chat Window Panel */}
      {isOpen && (
        <div className={`chatbot-window ${isMinimized ? 'chatbot-minimized' : ''}`}>
          {/* Header */}
          <div className="chatbot-header">
            <div className="chatbot-header-left">
              <div className="chatbot-avatar">
                <Bot size={18} />
                <span className="chatbot-status-ring" />
              </div>
              <div>
                <div className="chatbot-title-row">
                  <b>AeroBot AI</b>
                  <span className="chatbot-badge">v2.4 Satellite Feed</span>
                </div>
                <div className="chatbot-status-row">
                  <span className="chatbot-live-dot" />
                  <span>VIIRS & MODIS Telemetry Active</span>
                </div>
              </div>
            </div>

            <div className="chatbot-header-actions">
              <button
                className="chatbot-tool-btn"
                onClick={handleReset}
                title="Reset conversation"
                aria-label="Reset chat"
              >
                <RotateCcw size={14} />
              </button>
              <button
                className="chatbot-tool-btn"
                onClick={() => setIsMinimized(!isMinimized)}
                title={isMinimized ? 'Expand' : 'Minimize'}
                aria-label={isMinimized ? 'Expand' : 'Minimize'}
              >
                <ChevronDown size={16} className={isMinimized ? 'rotate-180 transition-transform' : 'transition-transform'} />
              </button>
              <button
                className="chatbot-tool-btn chatbot-close-btn"
                onClick={() => setIsOpen(false)}
                title="Close assistant"
                aria-label="Close assistant"
              >
                <X size={16} />
              </button>
            </div>
          </div>

          {!isMinimized && (
            <>
              {/* Message Feed */}
              <div className="chatbot-body">
                {messages.map(msg => (
                  <div key={msg.id} className={`chat-message ${msg.sender === 'user' ? 'chat-msg-user' : 'chat-msg-bot'}`}>
                    {msg.sender === 'bot' && (
                      <div className="chat-bot-icon">
                        <Sparkles size={14} />
                      </div>
                    )}
                    <div className="chat-bubble">
                      <div className="chat-bubble-text">
                        {renderFormattedText(msg.text)}
                      </div>
                      <span className="chat-bubble-time">{msg.timestamp}</span>

                      {/* Suggestions Chips attached to bot message */}
                      {msg.suggestions && msg.suggestions.length > 0 && (
                        <div className="chat-suggestions-wrap">
                          <span className="chat-suggest-title">Suggested questions:</span>
                          <div className="chat-suggest-chips">
                            {msg.suggestions.map((sug, sIdx) => (
                              <button
                                key={sIdx}
                                className="chat-chip"
                                onClick={() => handleSend(sug)}
                              >
                                {sug}
                                <ArrowUpRight size={11} className="chat-chip-arrow" />
                              </button>
                            ))}
                          </div>
                        </div>
                      )}
                    </div>
                  </div>
                ))}

                {loading && (
                  <div className="chat-message chat-msg-bot">
                    <div className="chat-bot-icon">
                      <Sparkles size={14} />
                    </div>
                    <div className="chat-bubble chat-thinking-bubble">
                      <div className="chat-thinking-dots">
                        <span /><span /><span />
                      </div>
                      <span className="chat-thinking-text">Querying satellite telemetry...</span>
                    </div>
                  </div>
                )}
                <div ref={messagesEndRef} />
              </div>

              {/* Input Area */}
              <form
                className="chatbot-input-row"
                onSubmit={e => {
                  e.preventDefault()
                  handleSend()
                }}
              >
                <input
                  ref={inputRef}
                  type="text"
                  placeholder="Ask about hotspots, subsidies, satellites, or AQI..."
                  value={input}
                  onChange={e => setInput(e.target.value)}
                  disabled={loading}
                />
                <button
                  type="submit"
                  className="chatbot-send-btn"
                  disabled={!input.trim() || loading}
                  aria-label="Send message"
                >
                  <Send size={15} />
                </button>
              </form>
            </>
          )}
        </div>
      )}
    </div>
  )
}
