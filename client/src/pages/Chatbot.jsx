import { useState, useRef, useEffect } from 'react'
import { Send, Bot, User, Sparkles, Clock } from 'lucide-react'
import axios from 'axios'
import { useAuth } from '../context/AuthContext'

export default function Chatbot() {
  const { user } = useAuth()
  const [messages, setMessages] = useState([
    {
      id: 1,
      type: 'bot',
      text: 'Hello! I\'m your AI HR Assistant powered by Gemini. Ask me about leave, payroll, benefits, work from home, travel, or any company policy.'
    }
  ])
  const [input, setInput] = useState('')
  const [loading, setLoading] = useState(false)
  const [suggestions, setSuggestions] = useState([])
  const messagesEndRef = useRef(null)

  const scrollToBottom = () => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' })
  }

  useEffect(() => {
    scrollToBottom()
  }, [messages])

  useEffect(() => {
    fetchSuggestions()
  }, [])

  const fetchSuggestions = async () => {
    try {
      const response = await axios.get('http://localhost:5000/api/chatbot/suggestions')
      setSuggestions(response.data.map(s => s.question))
    } catch (error) {
      console.error('Error fetching suggestions:', error)
      setSuggestions([
        'How many annual leave days do I get?',
        'What is the maternity leave policy?',
        'How can I claim medical insurance?',
        'What are the work from home guidelines?'
      ])
    }
  }

  const sendMessage = async (messageText) => {
    const trimmed = messageText.trim()
    if (!trimmed || loading) return

    const userMessage = {
      id: Date.now(),
      type: 'user',
      text: trimmed
    }

    setMessages((prev) => [...prev, userMessage])
    setInput('')
    setLoading(true)

    try {
      const response = await axios.post('http://localhost:5000/api/chatbot/chat', {
        query: trimmed,
        userId: user?.id
      })

      const botResponse = {
        id: Date.now() + 1,
        type: 'bot',
        text: response.data.answer,
        confidence: response.data.confidence,
        sources: response.data.sources
      }

      setMessages((prev) => [...prev, botResponse])
    } catch (error) {
      console.error('Error sending message:', error)
      const apiError = error.response?.data?.error
      const errorMessage = {
        id: Date.now() + 1,
        type: 'bot',
        text: apiError || 'Sorry, the AI assistant is unavailable right now. Check that GEMINI_API_KEY is set in .env and restart the server.',
        confidence: 0
      }
      setMessages((prev) => [...prev, errorMessage])
    } finally {
      setLoading(false)
    }
  }

  const handleSend = async (e) => {
    e.preventDefault()
    await sendMessage(input)
  }

  const handleSuggestionClick = async (question) => {
    setInput(question)
    await sendMessage(question)
  }

  return (
    <div className="h-[calc(100vh-200px)] flex flex-col">
      <div className="mb-6">
        <h2 className="text-3xl font-bold text-gray-900 flex items-center">
          <Sparkles className="w-8 h-8 mr-3 text-blue-600" />
          AI HR Assistant
        </h2>
        <p className="text-gray-600 mt-2">Powered by Google Gemini</p>
      </div>
      
      <div className="flex-1 bg-white rounded-lg shadow flex flex-col overflow-hidden">
        <div className="flex-1 overflow-y-auto p-4 space-y-4">
          {messages.map((message) => (
            <div
              key={message.id}
              className={`flex ${message.type === 'user' ? 'justify-end' : 'justify-start'}`}
            >
              <div
                className={`flex items-start max-w-[80%] ${
                  message.type === 'user' ? 'flex-row-reverse' : 'flex-row'
                }`}
              >
                <div
                  className={`flex-shrink-0 w-8 h-8 rounded-full flex items-center justify-center ${
                    message.type === 'user' ? 'bg-blue-600 ml-3' : 'bg-green-600 mr-3'
                  }`}
                >
                  {message.type === 'user' ? (
                    <User className="w-5 h-5 text-white" />
                  ) : (
                    <Bot className="w-5 h-5 text-white" />
                  )}
                </div>
                <div className="flex-1">
                  <div
                    className={`px-4 py-3 rounded-lg ${
                      message.type === 'user'
                        ? 'bg-blue-600 text-white'
                        : 'bg-gray-100 text-gray-900'
                    }`}
                  >
                    <p className="whitespace-pre-wrap">{message.text}</p>
                  </div>
                  {message.type === 'bot' && message.confidence !== undefined && (
                    <div className="mt-2 flex items-center gap-2">
                      <div className="flex items-center text-xs text-gray-500">
                        <Clock className="w-3 h-3 mr-1" />
                        Confidence: {Math.round(message.confidence * 100)}%
                      </div>
                      {message.sources && message.sources.length > 0 && (
                        <div className="flex items-center gap-1">
                          {message.sources.map((source, idx) => (
                            <span
                              key={idx}
                              className="text-xs bg-blue-100 text-blue-700 px-2 py-0.5 rounded-full"
                            >
                              {source.title}
                            </span>
                          ))}
                        </div>
                      )}
                    </div>
                  )}
                </div>
              </div>
            </div>
          ))}
          {loading && (
            <div className="flex justify-start">
              <div className="flex items-start max-w-[80%] flex-row">
                <div className="flex-shrink-0 w-8 h-8 rounded-full flex items-center justify-center bg-green-600 mr-3">
                  <Bot className="w-5 h-5 text-white" />
                </div>
                <div className="bg-gray-100 px-4 py-3 rounded-lg">
                  <div className="flex space-x-2">
                    <div className="w-2 h-2 bg-gray-400 rounded-full animate-bounce"></div>
                    <div className="w-2 h-2 bg-gray-400 rounded-full animate-bounce" style={{ animationDelay: '0.1s' }}></div>
                    <div className="w-2 h-2 bg-gray-400 rounded-full animate-bounce" style={{ animationDelay: '0.2s' }}></div>
                  </div>
                </div>
              </div>
            </div>
          )}
          <div ref={messagesEndRef} />
        </div>

        <form onSubmit={handleSend} className="border-t p-4">
          <div className="flex gap-3">
            <input
              type="text"
              value={input}
              onChange={(e) => setInput(e.target.value)}
              placeholder="Ask about policies, leave, payroll, or anything else..."
              className="flex-1 border rounded-lg px-4 py-3 focus:outline-none focus:ring-2 focus:ring-blue-500"
              disabled={loading}
            />
            <button
              type="submit"
              disabled={loading}
              className="bg-blue-600 text-white px-6 py-3 rounded-lg hover:bg-blue-700 flex items-center disabled:opacity-50 disabled:cursor-not-allowed"
            >
              <Send className="w-5 h-5" />
            </button>
          </div>
        </form>
      </div>

      <div className="mt-4 bg-blue-50 rounded-lg p-4">
        <h3 className="font-semibold text-blue-900 mb-2 flex items-center">
          <Sparkles className="w-4 h-4 mr-2" />
          Suggested Questions:
        </h3>
        <div className="flex flex-wrap gap-2">
          {suggestions.slice(0, 4).map((question) => (
            <button
              key={question}
              type="button"
              onClick={() => handleSuggestionClick(question)}
              disabled={loading}
              className="bg-white text-blue-700 px-3 py-1 rounded-full text-sm hover:bg-blue-100 border border-blue-200 transition-colors disabled:opacity-50"
            >
              {question}
            </button>
          ))}
        </div>
      </div>
    </div>
  )
}
