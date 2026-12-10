import { useState, useEffect, useRef } from 'react';
import {
  Bot,
  MessageSquare,
  FolderKanban,
  BarChart3,
  LogOut,
  Send,
  Plus,
  Upload,
  FileText,
  Trash2,
  Users,
  Sparkles,
  BookOpen,
  Zap,
} from 'lucide-react';
import api from '../services/api';

export default function DashboardPage({ user, onLogout }) {
  const [activeTab, setActiveTab] = useState('chat'); // 'chat' | 'kb' | 'admin'
  const [knowledgeBases, setKnowledgeBases] = useState([]);
  const [documents, setDocuments] = useState([]);
  const [sessions, setSessions] = useState([]);
  const [analytics, setAnalytics] = useState(null);
  const [orgUsers, setOrgUsers] = useState([]);

  // Chat states
  const [selectedKbId, setSelectedKbId] = useState('');
  const [currentSessionId, setCurrentSessionId] = useState(null);
  const [messages, setMessages] = useState([]);
  const [query, setQuery] = useState('');
  const [asking, setAsking] = useState(false);
  const chatEndRef = useRef(null);

  // KB & Upload states
  const [kbName, setKbName] = useState('');
  const [kbDesc, setKbDesc] = useState('');
  const [uploadKbId, setUploadKbId] = useState('');
  const [uploadFile, setUploadFile] = useState(null);
  const [uploading, setUploading] = useState(false);

  // Add User state
  const [newUser, setNewUser] = useState({
    name: '',
    email: '',
    password: '',
    role: 'employee',
    departmentId: 'General',
  });

  const canManageDocs = ['org_admin', 'super_admin', 'knowledge_manager'].includes(user.role);
  const isAdmin = ['org_admin', 'super_admin'].includes(user.role);

  useEffect(() => {
    fetchAllData();
  }, []);

  useEffect(() => {
    chatEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages]);

  const fetchAllData = async () => {
    try {
      const [kbRes, docRes, sessRes, anaRes] = await Promise.all([
        api.get('/org/knowledge-bases'),
        api.get('/documents'),
        api.get('/chat/sessions'),
        api.get('/org/analytics'),
      ]);

      setKnowledgeBases(kbRes.data.data);
      if (kbRes.data.data.length > 0 && !uploadKbId) {
        setUploadKbId(kbRes.data.data[0]._id);
      }
      setDocuments(docRes.data.data);
      setSessions(sessRes.data.data);
      setAnalytics(anaRes.data.data);

      if (isAdmin) {
        const usersRes = await api.get('/org/users');
        setOrgUsers(usersRes.data.data);
      }
    } catch (err) {
      console.error('Failed to load workspace data:', err);
    }
  };

  // Load existing chat session
  const handleSelectSession = async (sessionId) => {
    try {
      const res = await api.get(`/chat/sessions/${sessionId}`);
      setCurrentSessionId(res.data.data._id);
      setMessages(res.data.data.messages || []);
      setActiveTab('chat');
    } catch (err) {
      console.error(err);
    }
  };

  const handleNewChat = () => {
    setCurrentSessionId(null);
    setMessages([]);
    setActiveTab('chat');
  };

  // Send RAG Query
  const handleAskQuestion = async (e) => {
    e.preventDefault();
    if (!query.trim() || asking) return;

    const userText = query;
    const clientStart = Date.now();
    setQuery('');
    setMessages((prev) => [...prev, { role: 'user', content: userText }]);
    setAsking(true);

    try {
      const res = await api.post('/chat/ask', {
        query: userText,
        sessionId: currentSessionId,
        knowledgeBaseId: selectedKbId || null,
      });

      const clientFallbackSec = ((Date.now() - clientStart) / 1000).toFixed(2);
      const { sessionId, messages: updatedMessages, responseTimeSec } = res.data.data;

      // Ensure latest assistant message always has responseTimeSec
      const enrichedMessages = (updatedMessages || []).map((m, i) => {
        if (i === updatedMessages.length - 1 && m.role === 'assistant' && !m.responseTimeSec) {
          return { ...m, responseTimeSec: responseTimeSec || clientFallbackSec };
        }
        return m;
      });

      setCurrentSessionId(sessionId);
      setMessages(enrichedMessages);
      fetchAllData(); // Refresh sessions & analytics
    } catch (err) {
      setMessages((prev) => [
        ...prev,
        {
          role: 'assistant',
          content: err.response?.data?.message || 'Error generating response. Please try again.',
          citations: [],
        },
      ]);
    } finally {
      setAsking(false);
    }
  };

  // Create Knowledge Base
  const handleCreateKB = async (e) => {
    e.preventDefault();
    if (!kbName.trim()) return;
    try {
      const res = await api.post('/org/knowledge-bases', { name: kbName, description: kbDesc });
      setKbName('');
      setKbDesc('');
      setUploadKbId(res.data.data._id);
      fetchAllData();
    } catch (err) {
      alert(err.response?.data?.message || 'Failed to create Knowledge Base');
    }
  };

  // Upload Document
  const handleUploadDocument = async (e) => {
    e.preventDefault();
    if (!uploadFile || !uploadKbId) return;

    const formData = new FormData();
    formData.append('file', uploadFile);
    formData.append('knowledgeBaseId', uploadKbId);
    formData.append('title', uploadFile.name);

    setUploading(true);
    try {
      await api.post('/documents/upload', formData, {
        headers: { 'Content-Type': 'multipart/form-data' },
      });
      setUploadFile(null);
      e.target.reset();
      fetchAllData();
      alert('Document uploaded and embedded successfully!');
    } catch (err) {
      alert(err.response?.data?.message || 'Upload failed');
    } finally {
      setUploading(false);
    }
  };

  // Delete Document
  const handleDeleteDocument = async (id) => {
    if (!confirm('Delete this document and its vector embeddings?')) return;
    try {
      await api.delete(`/documents/${id}`);
      fetchAllData();
    } catch (err) {
      alert(err.response?.data?.message || 'Delete failed');
    }
  };

  // Add Employee
  const handleAddUser = async (e) => {
    e.preventDefault();
    try {
      await api.post('/org/users', newUser);
      setNewUser({ name: '', email: '', password: '', role: 'employee', departmentId: 'General' });
      fetchAllData();
      alert('Team member added successfully!');
    } catch (err) {
      alert(err.response?.data?.message || 'Failed to add user');
    }
  };

  return (
    <div className="min-h-screen bg-slate-950 text-slate-100 flex">
      {/* Sidebar */}
      <aside className="w-72 bg-slate-900 border-r border-slate-800 flex flex-col justify-between p-4">
        <div>
          <div className="flex items-center gap-3 px-2 py-3 border-b border-slate-800 mb-4">
            <div className="p-2 bg-indigo-600/20 border border-indigo-500/30 rounded-lg text-indigo-400">
              <Bot className="w-6 h-6" />
            </div>
            <div className="overflow-hidden">
              <h1 className="font-bold text-sm truncate">{user.organizationName || 'Enterprise AI'}</h1>
              <p className="text-xs text-slate-400 capitalize">{user.role.replace('_', ' ')}</p>
            </div>
          </div>

          <button
            onClick={handleNewChat}
            className="w-full mb-4 py-2.5 px-3 bg-indigo-600 hover:bg-indigo-500 rounded-lg text-sm font-medium flex items-center justify-center gap-2 transition cursor-pointer"
          >
            <Plus className="w-4 h-4" /> New AI Chat
          </button>

          {/* Navigation */}
          <nav className="space-y-1 mb-6">
            <button
              onClick={() => setActiveTab('chat')}
              className={`w-full flex items-center gap-3 px-3 py-2 rounded-lg text-sm transition cursor-pointer ${
                activeTab === 'chat' ? 'bg-slate-800 text-white font-medium' : 'text-slate-400 hover:bg-slate-800/50'
              }`}
            >
              <MessageSquare className="w-4 h-4" /> AI Assistant
            </button>

            <button
              onClick={() => setActiveTab('kb')}
              className={`w-full flex items-center gap-3 px-3 py-2 rounded-lg text-sm transition cursor-pointer ${
                activeTab === 'kb' ? 'bg-slate-800 text-white font-medium' : 'text-slate-400 hover:bg-slate-800/50'
              }`}
            >
              <FolderKanban className="w-4 h-4" /> Knowledge Bases
            </button>

            <button
              onClick={() => setActiveTab('admin')}
              className={`w-full flex items-center gap-3 px-3 py-2 rounded-lg text-sm transition cursor-pointer ${
                activeTab === 'admin' ? 'bg-slate-800 text-white font-medium' : 'text-slate-400 hover:bg-slate-800/50'
              }`}
            >
              <BarChart3 className="w-4 h-4" /> Analytics & Team
            </button>
          </nav>

          {/* Recent Chat Sessions */}
          <div className="border-t border-slate-800 pt-4">
            <p className="px-3 text-xs font-semibold text-slate-500 uppercase tracking-wider mb-2">
              Recent Chats
            </p>
            <div className="space-y-1 max-h-56 overflow-y-auto">
              {sessions.length === 0 && (
                <p className="px-3 text-xs text-slate-500">No conversations yet</p>
              )}
              {sessions.map((s) => (
                <button
                  key={s._id}
                  onClick={() => handleSelectSession(s._id)}
                  className={`w-full text-left px-3 py-2 rounded-lg text-xs truncate transition cursor-pointer ${
                    currentSessionId === s._id
                      ? 'bg-indigo-600/20 text-indigo-300 border border-indigo-500/30'
                      : 'text-slate-400 hover:bg-slate-800/50'
                  }`}
                >
                  {s.title}
                </button>
              ))}
            </div>
          </div>
        </div>

        {/* User Footer */}
        <div className="border-t border-slate-800 pt-4 flex items-center justify-between px-2">
          <div className="overflow-hidden">
            <p className="text-sm font-medium truncate">{user.name}</p>
            <p className="text-xs text-slate-400 truncate">{user.email}</p>
          </div>
          <button
            onClick={onLogout}
            title="Logout"
            className="p-2 text-slate-400 hover:text-red-400 hover:bg-slate-800 rounded-lg transition cursor-pointer"
          >
            <LogOut className="w-4 h-4" />
          </button>
        </div>
      </aside>

      {/* Main Content */}
      <main className="flex-1 flex flex-col h-screen overflow-hidden">
        {/* TAB 1: AI CHAT */}
        {activeTab === 'chat' && (
          <>
            {/* Top Bar */}
            <header className="h-16 border-b border-slate-800 px-6 flex items-center justify-between bg-slate-900/50">
              <div className="flex items-center gap-2">
                <Sparkles className="w-5 h-5 text-indigo-400" />
                <h2 className="font-semibold text-sm">Enterprise Knowledge Chat</h2>
              </div>

              <div className="flex items-center gap-2">
                <span className="text-xs text-slate-400">Scope:</span>
                <select
                  value={selectedKbId}
                  onChange={(e) => setSelectedKbId(e.target.value)}
                  className="bg-slate-900 border border-slate-700 rounded-lg px-3 py-1.5 text-xs focus:outline-none focus:border-indigo-500"
                >
                  <option value="">All Knowledge Bases</option>
                  {knowledgeBases.map((kb) => (
                    <option key={kb._id} value={kb._id}>
                      {kb.name}
                    </option>
                  ))}
                </select>
              </div>
            </header>

            {/* Messages Area */}
            <div className="flex-1 overflow-y-auto p-6 space-y-6">
              {messages.length === 0 ? (
                <div className="h-full flex flex-col items-center justify-center text-center max-w-lg mx-auto">
                  <div className="p-4 bg-indigo-600/10 border border-indigo-500/20 rounded-2xl text-indigo-400 mb-4">
                    <Bot className="w-10 h-10" />
                  </div>
                  <h3 className="text-lg font-semibold mb-2">Ask anything about your company docs</h3>
                  <p className="text-sm text-slate-400">
                    Responses are grounded strictly in your organization's uploaded PDFs, policies, and guides with verified source citations.
                  </p>
                </div>
              ) : (
                messages.map((msg, idx) => (
                  <div
                    key={idx}
                    className={`flex ${msg.role === 'user' ? 'justify-end' : 'justify-start'}`}
                  >
                    <div
                      className={`max-w-3xl rounded-2xl p-4 ${
                        msg.role === 'user'
                          ? 'bg-indigo-600 text-white'
                          : 'bg-slate-900 border border-slate-800 text-slate-100'
                      }`}
                    >
                      <p className="text-sm whitespace-pre-wrap leading-relaxed">{msg.content}</p>

                      {/* AI Response Time Badge */}
                      {msg.role === 'assistant' && msg.responseTimeSec && (
                        <div className="mt-3 flex items-center gap-2">
                          <span className="inline-flex items-center gap-1 rounded-full bg-emerald-500/10 border border-emerald-500/20 px-2.5 py-0.5 text-[11px] font-medium text-emerald-400">
                            <Zap className="w-3 h-3" /> {msg.responseTimeSec}s response time
                          </span>
                        </div>
                      )}

                      {/* Citations */}
                      {msg.citations && msg.citations.length > 0 && (
                        <div className="mt-4 pt-3 border-t border-slate-800">
                          <p className="text-xs font-semibold text-slate-400 flex items-center gap-1.5 mb-2">
                            <BookOpen className="w-3.5 h-3.5 text-indigo-400" /> Verified Sources:
                          </p>
                          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                            {msg.citations.map((cit, cIdx) => (
                              <div
                                key={cIdx}
                                className="p-2.5 rounded-lg bg-slate-950 border border-slate-800 text-xs"
                              >
                                <div className="flex items-center justify-between font-medium text-indigo-300 mb-1">
                                  <span className="truncate">{cit.documentTitle}</span>
                                  <span className="text-[10px] bg-indigo-500/10 px-1.5 py-0.5 rounded">
                                    Match {(cit.score * 100).toFixed(0)}%
                                  </span>
                                </div>
                                <p className="text-slate-400 line-clamp-2 text-[11px]">{cit.snippet}</p>
                              </div>
                            ))}
                          </div>
                        </div>
                      )}
                    </div>
                  </div>
                ))
              )}

              {asking && (
                <div className="flex justify-start">
                  <div className="bg-slate-900 border border-slate-800 rounded-2xl px-4 py-3 text-sm text-slate-400 animate-pulse">
                    Searching knowledge base & generating grounded answer...
                  </div>
                </div>
              )}
              <div ref={chatEndRef} />
            </div>

            {/* Input Box */}
            <form onSubmit={handleAskQuestion} className="p-4 border-t border-slate-800 bg-slate-900/50">
              <div className="max-w-4xl mx-auto flex gap-3">
                <input
                  type="text"
                  value={query}
                  onChange={(e) => setQuery(e.target.value)}
                  placeholder="Ask a question from your company knowledge base..."
                  className="flex-1 bg-slate-950 border border-slate-800 rounded-xl px-4 py-3 text-sm focus:outline-none focus:border-indigo-500"
                />
                <button
                  type="submit"
                  disabled={asking || !query.trim()}
                  className="px-5 py-3 bg-indigo-600 hover:bg-indigo-500 disabled:opacity-50 rounded-xl font-medium text-sm flex items-center gap-2 transition cursor-pointer"
                >
                  <Send className="w-4 h-4" /> Ask
                </button>
              </div>
            </form>
          </>
        )}

        {/* TAB 2: KNOWLEDGE BASES & DOCUMENT UPLOAD */}
        {activeTab === 'kb' && (
          <div className="flex-1 overflow-y-auto p-8 max-w-6xl mx-auto w-full space-y-8">
            <div>
              <h2 className="text-xl font-bold">Knowledge Bases & Documents</h2>
              <p className="text-sm text-slate-400">
                Organize company documents into folders and index them with Gemini vector embeddings.
              </p>
            </div>

            {canManageDocs && (
              <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                {/* Create KB Card */}
                <form
                  onSubmit={handleCreateKB}
                  className="bg-slate-900 border border-slate-800 rounded-2xl p-6 space-y-4"
                >
                  <h3 className="font-semibold text-base flex items-center gap-2">
                    <FolderKanban className="w-5 h-5 text-indigo-400" /> 1. Create Knowledge Base
                  </h3>
                  <input
                    type="text"
                    required
                    placeholder="e.g., HR Policies, Engineering SOPs"
                    value={kbName}
                    onChange={(e) => setKbName(e.target.value)}
                    className="w-full bg-slate-950 border border-slate-800 rounded-lg px-3.5 py-2.5 text-sm focus:outline-none focus:border-indigo-500"
                  />
                  <input
                    type="text"
                    placeholder="Short description (optional)"
                    value={kbDesc}
                    onChange={(e) => setKbDesc(e.target.value)}
                    className="w-full bg-slate-950 border border-slate-800 rounded-lg px-3.5 py-2.5 text-sm focus:outline-none focus:border-indigo-500"
                  />
                  <button
                    type="submit"
                    className="px-4 py-2 bg-indigo-600 hover:bg-indigo-500 rounded-lg text-sm font-medium cursor-pointer"
                  >
                    Create Knowledge Base
                  </button>
                </form>

                {/* Upload Document Card */}
                <form
                  onSubmit={handleUploadDocument}
                  className="bg-slate-900 border border-slate-800 rounded-2xl p-6 space-y-4"
                >
                  <h3 className="font-semibold text-base flex items-center gap-2">
                    <Upload className="w-5 h-5 text-emerald-400" /> 2. Upload & Embed Document
                  </h3>
                  <select
                    required
                    value={uploadKbId}
                    onChange={(e) => setUploadKbId(e.target.value)}
                    className="w-full bg-slate-950 border border-slate-800 rounded-lg px-3.5 py-2.5 text-sm focus:outline-none focus:border-indigo-500"
                  >
                    <option value="">Select Knowledge Base</option>
                    {knowledgeBases.map((kb) => (
                      <option key={kb._id} value={kb._id}>
                        {kb.name}
                      </option>
                    ))}
                  </select>
                  <input
                    type="file"
                    accept=".pdf,.txt,.md,.csv"
                    required
                    onChange={(e) => setUploadFile(e.target.files[0])}
                    className="w-full text-sm text-slate-400 file:mr-4 file:py-2 file:px-4 file:rounded-lg file:border-0 file:text-xs file:font-semibold file:bg-slate-800 file:text-slate-200 hover:file:bg-slate-700"
                  />
                  <button
                    type="submit"
                    disabled={uploading || knowledgeBases.length === 0}
                    className="px-4 py-2 bg-emerald-600 hover:bg-emerald-500 disabled:opacity-50 rounded-lg text-sm font-medium cursor-pointer"
                  >
                    {uploading ? 'Extracting & Embedding...' : 'Upload & Index Document'}
                  </button>
                </form>
              </div>
            )}

            {/* Documents Table */}
            <div className="bg-slate-900 border border-slate-800 rounded-2xl overflow-hidden">
              <div className="px-6 py-4 border-b border-slate-800 flex items-center justify-between">
                <h3 className="font-semibold text-sm">Indexed Documents ({documents.length})</h3>
              </div>
              <div className="divide-y divide-slate-800">
                {documents.length === 0 ? (
                  <p className="p-6 text-sm text-slate-400">
                    No documents uploaded yet. Create a Knowledge Base and upload a PDF or TXT file above.
                  </p>
                ) : (
                  documents.map((doc) => (
                    <div key={doc._id} className="px-6 py-4 flex items-center justify-between">
                      <div className="flex items-center gap-3">
                        <FileText className="w-5 h-5 text-indigo-400" />
                        <div>
                          <p className="text-sm font-medium">{doc.title}</p>
                          <p className="text-xs text-slate-400">
                            KB: {doc.knowledgeBaseId?.name || 'General'} • {doc.chunkCount} Vector Chunks •{' '}
                            <span className="text-emerald-400 capitalize">{doc.status}</span>
                          </p>
                        </div>
                      </div>
                      {canManageDocs && (
                        <button
                          onClick={() => handleDeleteDocument(doc._id)}
                          className="p-2 text-slate-400 hover:text-red-400 rounded-lg hover:bg-slate-800 cursor-pointer"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      )}
                    </div>
                  ))
                )}
              </div>
            </div>
          </div>
        )}

        {/* TAB 3: ANALYTICS & TEAM MANAGEMENT */}
        {activeTab === 'admin' && (
          <div className="flex-1 overflow-y-auto p-8 max-w-6xl mx-auto w-full space-y-8">
            <div>
              <h2 className="text-xl font-bold">Organization Analytics & Team</h2>
              <p className="text-sm text-slate-400">Monitor RAG usage, vector storage, and manage employee roles.</p>
            </div>

            {analytics && (
              <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-6 gap-4">
                {[
                  { label: 'Team Members', value: analytics.totalUsers },
                  { label: 'Knowledge Bases', value: analytics.totalKnowledgeBases },
                  { label: 'Documents', value: analytics.totalDocuments },
                  { label: 'Vector Chunks', value: analytics.totalVectorChunks },
                  { label: 'Chat Sessions', value: analytics.totalSessions },
                  { label: 'AI Queries', value: analytics.totalQueries },
                ].map((stat, i) => (
                  <div key={i} className="bg-slate-900 border border-slate-800 rounded-xl p-4">
                    <p className="text-xs text-slate-400">{stat.label}</p>
                    <p className="text-2xl font-bold mt-1 text-indigo-400">{stat.value}</p>
                  </div>
                ))}
              </div>
            )}

            {isAdmin && (
              <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
                <form
                  onSubmit={handleAddUser}
                  className="bg-slate-900 border border-slate-800 rounded-2xl p-6 space-y-4"
                >
                  <h3 className="font-semibold text-base flex items-center gap-2">
                    <Users className="w-5 h-5 text-indigo-400" /> Add Team Member
                  </h3>
                  <input
                    type="text"
                    required
                    placeholder="Employee Name"
                    value={newUser.name}
                    onChange={(e) => setNewUser({ ...newUser, name: e.target.value })}
                    className="w-full bg-slate-950 border border-slate-800 rounded-lg px-3 py-2 text-sm"
                  />
                  <input
                    type="email"
                    required
                    placeholder="Employee Email"
                    value={newUser.email}
                    onChange={(e) => setNewUser({ ...newUser, email: e.target.value })}
                    className="w-full bg-slate-950 border border-slate-800 rounded-lg px-3 py-2 text-sm"
                  />
                  <input
                    type="password"
                    required
                    minLength={6}
                    placeholder="Temporary Password"
                    value={newUser.password}
                    onChange={(e) => setNewUser({ ...newUser, password: e.target.value })}
                    className="w-full bg-slate-950 border border-slate-800 rounded-lg px-3 py-2 text-sm"
                  />
                  <select
                    value={newUser.role}
                    onChange={(e) => setNewUser({ ...newUser, role: e.target.value })}
                    className="w-full bg-slate-950 border border-slate-800 rounded-lg px-3 py-2 text-sm"
                  >
                    <option value="employee">Employee (Chat Only)</option>
                    <option value="knowledge_manager">Knowledge Manager (Upload + Chat)</option>
                    <option value="org_admin">Org Admin (Full Access)</option>
                  </select>
                  <button
                    type="submit"
                    className="w-full py-2 bg-indigo-600 hover:bg-indigo-500 rounded-lg text-sm font-medium cursor-pointer"
                  >
                    Add User
                  </button>
                </form>

                <div className="lg:col-span-2 bg-slate-900 border border-slate-800 rounded-2xl overflow-hidden">
                  <div className="px-6 py-4 border-b border-slate-800">
                    <h3 className="font-semibold text-sm">Organization Users ({orgUsers.length})</h3>
                  </div>
                  <div className="divide-y divide-slate-800">
                    {orgUsers.map((u) => (
                      <div key={u._id} className="px-6 py-3.5 flex items-center justify-between">
                        <div>
                          <p className="text-sm font-medium">{u.name}</p>
                          <p className="text-xs text-slate-400">{u.email}</p>
                        </div>
                        <span className="text-xs px-2.5 py-1 rounded-full bg-slate-800 text-indigo-300 capitalize">
                          {u.role.replace('_', ' ')}
                        </span>
                      </div>
                    ))}
                  </div>
                </div>
              </div>
            )}
          </div>
        )}
      </main>
    </div>
  );
}