/**
 * FileChat AI — Frontend Application
 * Handles file upload, chat, chunk viewing, and model selection.
 */

// ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
//  State
// ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━

const state = {
  files: [],
  activeFileId: null,
  isLoading: false,
  chatHistory: {},    // { fileId: [ {role, content}, ... ] }
};

// ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
//  DOM References
// ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━

const $ = (sel) => document.querySelector(sel);
const $$ = (sel) => document.querySelectorAll(sel);

const sidebar = $('#sidebar');
const sidebarToggle = $('#sidebar-toggle');
const mobileSidebarBtn = $('#mobile-sidebar-btn');
const dropZone = $('#drop-zone');
const fileInput = $('#file-input');
const filesList = $('#files-list');
const fileCount = $('#file-count');
const strategySelect = $('#strategy-select');
const chunkSizeInput = $('#chunk-size');
const chunkOverlapInput = $('#chunk-overlap');
const temperatureInput = $('#temperature');
const maxTokensInput = $('#max-tokens');
const modelSelect = $('#model-select');
const chatContainer = $('#chat-container');
const welcomeScreen = $('#welcome-screen');
const messagesEl = $('#messages');
const inputArea = $('#input-area');
const messageInput = $('#message-input');
const sendBtn = $('#send-btn');
const topbarTitle = $('#topbar-title');
const topbarSubtitle = $('#topbar-subtitle');
const chunksToggleBtn = $('#chunks-toggle-btn');
const chunksPanel = $('#chunks-panel');
const closeChunksBtn = $('#close-chunks-btn');
const chunksInfo = $('#chunks-info');
const chunksList = $('#chunks-list');
const uploadOverlay = $('#upload-overlay');
const uploadStatusTitle = $('#upload-status-title');
const uploadStatusText = $('#upload-status-text');
const uploadProgressFill = $('#upload-progress-fill');
const activeModelLabel = $('#active-model-label');

// ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
//  Markdown Setup
// ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━

marked.setOptions({
  highlight: function(code, lang) {
    if (lang && hljs.getLanguage(lang)) {
      return hljs.highlight(code, { language: lang }).value;
    }
    return hljs.highlightAuto(code).value;
  },
  breaks: true,
});

// ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
//  Toast Notifications
// ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━

function showToast(message, type = 'info') {
  let container = document.querySelector('.toast-container');
  if (!container) {
    container = document.createElement('div');
    container.className = 'toast-container';
    document.body.appendChild(container);
  }

  const icons = { success: '✓', error: '✗', info: 'ℹ' };
  const toast = document.createElement('div');
  toast.className = `toast ${type}`;
  toast.innerHTML = `<span>${icons[type] || 'ℹ'}</span> ${message}`;
  container.appendChild(toast);

  setTimeout(() => toast.remove(), 4000);
}

// ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
//  File Upload
// ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━

function setupUpload() {
  // Click to upload
  dropZone.addEventListener('click', () => fileInput.click());

  // File selected
  fileInput.addEventListener('change', (e) => {
    if (e.target.files.length > 0) {
      uploadFile(e.target.files[0]);
      fileInput.value = '';
    }
  });

  // Drag & Drop
  dropZone.addEventListener('dragover', (e) => {
    e.preventDefault();
    dropZone.classList.add('drag-over');
  });

  dropZone.addEventListener('dragleave', () => {
    dropZone.classList.remove('drag-over');
  });

  dropZone.addEventListener('drop', (e) => {
    e.preventDefault();
    dropZone.classList.remove('drag-over');
    if (e.dataTransfer.files.length > 0) {
      uploadFile(e.dataTransfer.files[0]);
    }
  });
}

async function uploadFile(file) {
  // Validate
  const allowed = ['.pdf', '.txt', '.csv', '.md', '.docx'];
  const ext = '.' + file.name.split('.').pop().toLowerCase();
  if (!allowed.includes(ext)) {
    showToast(`Unsupported file type: ${ext}`, 'error');
    return;
  }

  // Show overlay
  uploadOverlay.classList.remove('hidden');
  uploadProgressFill.style.width = '10%';
  uploadStatusTitle.textContent = 'Uploading file...';
  uploadStatusText.textContent = `${file.name} (${formatSize(file.size)})`;

  const formData = new FormData();
  formData.append('file', file);
  formData.append('strategy', strategySelect.value);
  formData.append('chunk_size', chunkSizeInput.value);
  formData.append('chunk_overlap', chunkOverlapInput.value);

  try {
    uploadProgressFill.style.width = '30%';
    uploadStatusTitle.textContent = 'Processing document...';
    uploadStatusText.textContent = 'Loading → Chunking → Embedding → Storing';

    const res = await fetch('/api/upload', {
      method: 'POST',
      body: formData,
    });

    uploadProgressFill.style.width = '90%';

    if (!res.ok) {
      const err = await res.json();
      throw new Error(err.detail || 'Upload failed');
    }

    const data = await res.json();
    uploadProgressFill.style.width = '100%';

    showToast(`${file.name} processed — ${data.file.num_chunks} chunks created`, 'success');
    await loadFiles();
    selectFile(data.file.id);
  } catch (err) {
    showToast(`Upload failed: ${err.message}`, 'error');
  } finally {
    setTimeout(() => {
      uploadOverlay.classList.add('hidden');
      uploadProgressFill.style.width = '0%';
    }, 500);
  }
}

// ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
//  Files Management
// ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━

async function loadFiles() {
  try {
    const res = await fetch('/api/files');
    const data = await res.json();
    state.files = data.files || [];
    renderFilesList();
  } catch (err) {
    console.error('Failed to load files:', err);
  }
}

function renderFilesList() {
  fileCount.textContent = state.files.length;

  if (state.files.length === 0) {
    filesList.innerHTML = `
      <div class="empty-state">
        <svg width="32" height="32" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5">
          <path d="M14 2H6a2 2 0 00-2 2v16a2 2 0 002 2h12a2 2 0 002-2V8z"/>
          <polyline points="14,2 14,8 20,8"/>
        </svg>
        <p>No files uploaded yet</p>
      </div>
    `;
    return;
  }

  filesList.innerHTML = state.files.map(f => {
    const isActive = f.id === state.activeFileId;
    const icon = getFileIcon(f.filename);
    return `
      <div class="file-card ${isActive ? 'active' : ''}" data-id="${f.id}" onclick="selectFile('${f.id}')">
        <div class="file-card-header">
          <span class="file-icon">${icon}</span>
          <span class="file-name" title="${f.filename}">${f.filename}</span>
          <div style="display:flex; gap:4px">
            <button class="file-delete-btn" onclick="event.stopPropagation(); reindexFile('${f.id}')" title="Re-index file with current settings">
              <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
                <path d="M3 12a9 9 0 1 0 9-9 9.75 9.75 0 0 0-6.74 2.74L3 8"/><path d="M3 3v5h5"/>
              </svg>
            </button>
            <button class="file-delete-btn" onclick="event.stopPropagation(); deleteFileById('${f.id}')" title="Delete file">
              <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
                <polyline points="3,6 5,6 21,6"/><path d="M19 6v14a2 2 0 01-2 2H7a2 2 0 01-2-2V6m3 0V4a2 2 0 012-2h4a2 2 0 012 2v2"/>
              </svg>
            </button>
          </div>
        </div>
        <div class="file-meta">
          <span class="tag tag-chunks">${f.num_chunks} chunks</span>
          <span class="tag tag-strategy">${f.chunk_strategy}</span>
          <span>${formatSize(f.file_size)}</span>
        </div>
      </div>
    `;
  }).join('');
}

function getFileIcon(filename) {
  const ext = filename.split('.').pop().toLowerCase();
  const icons = {
    pdf: '📕', txt: '📄', csv: '📊', md: '📝', docx: '📘',
  };
  return icons[ext] || '📄';
}

function formatSize(bytes) {
  if (bytes < 1024) return bytes + ' B';
  if (bytes < 1024 * 1024) return (bytes / 1024).toFixed(1) + ' KB';
  return (bytes / (1024 * 1024)).toFixed(1) + ' MB';
}

function selectFile(fileId) {
  state.activeFileId = fileId;
  const file = state.files.find(f => f.id === fileId);

  // Update UI
  welcomeScreen.style.display = 'none';
  inputArea.style.display = 'block';
  chunksToggleBtn.style.display = 'flex';

  topbarTitle.textContent = file ? file.filename : 'FileChat AI';
  topbarSubtitle.textContent = file ? `${file.num_chunks} chunks · ${file.chunk_strategy} strategy` : '';

  renderFilesList();
  renderChatHistory();

  // Focus input
  messageInput.focus();
}

async function deleteFileById(fileId) {
  if (!confirm('Delete this file and all its data?')) return;

  try {
    const res = await fetch(`/api/files/${fileId}`, { method: 'DELETE' });
    if (!res.ok) throw new Error('Delete failed');

    showToast('File deleted', 'success');
    delete state.chatHistory[fileId];

    if (state.activeFileId === fileId) {
      state.activeFileId = null;
      welcomeScreen.style.display = 'flex';
      inputArea.style.display = 'none';
      chunksToggleBtn.style.display = 'none';
      chunksPanel.classList.add('hidden');
      messagesEl.innerHTML = '';
      topbarTitle.textContent = 'FileChat AI';
      topbarSubtitle.textContent = 'Upload a file to start chatting';
    }

    await loadFiles();
  } catch (err) {
    showToast('Failed to delete file', 'error');
  }
}

// ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
//  Chat
// ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━

async function reindexFile(fileId) {
  if (!confirm('Re-index this file with the current chunking strategy and sizes?')) return;
  
  uploadOverlay.classList.remove('hidden');
  uploadProgressFill.style.width = '20%';
  uploadStatusTitle.textContent = 'Re-indexing...';
  uploadStatusText.textContent = 'Processing chunks with new strategy';

  const formData = new FormData();
  formData.append('strategy', strategySelect.value);
  formData.append('chunk_size', chunkSizeInput.value);
  formData.append('chunk_overlap', chunkOverlapInput.value);

  try {
    const res = await fetch(`/api/reindex/${fileId}`, {
      method: 'POST',
      body: formData,
    });
    
    uploadProgressFill.style.width = '90%';
    if (!res.ok) throw new Error('Re-index failed');
    
    showToast('File re-indexed successfully', 'success');
    await loadFiles();
    if (state.activeFileId === fileId) {
      selectFile(fileId);
    }
  } catch (err) {
    showToast('Failed to re-index file', 'error');
  } finally {
    setTimeout(() => {
      uploadOverlay.classList.add('hidden');
      uploadProgressFill.style.width = '0%';
    }, 500);
  }
}

function setupChat() {
  // Send on button click
  sendBtn.addEventListener('click', sendMessage);

  // Send on Enter (Shift+Enter for newline)
  messageInput.addEventListener('keydown', (e) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      sendMessage();
    }
  });

  // Auto-resize textarea
  messageInput.addEventListener('input', () => {
    messageInput.style.height = 'auto';
    messageInput.style.height = Math.min(messageInput.scrollHeight, 160) + 'px';
    sendBtn.disabled = !messageInput.value.trim();
  });

  // Model change
  modelSelect.addEventListener('change', () => {
    const selected = modelSelect.options[modelSelect.selectedIndex];
    activeModelLabel.textContent = selected.text;
  });
}

async function sendMessage() {
  const text = messageInput.value.trim();
  if (!text || !state.activeFileId || state.isLoading) return;

  // Init history for this file
  if (!state.chatHistory[state.activeFileId]) {
    state.chatHistory[state.activeFileId] = [];
  }

  // Add user message
  state.chatHistory[state.activeFileId].push({ role: 'user', content: text });
  renderChatHistory();

  // Clear input
  messageInput.value = '';
  messageInput.style.height = 'auto';
  sendBtn.disabled = true;

  // Show typing indicator
  state.isLoading = true;
  showTypingIndicator();

  try {
    const res = await fetch('/api/chat/stream', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        file_id: state.activeFileId,
        question: text,
        model: modelSelect.value,
        temperature: parseFloat(temperatureInput.value) || 0.3,
        max_tokens: parseInt(maxTokensInput.value) || 1000,
        top_k: 5,
      }),
    });

    if (!res.ok) throw new Error('Chat stream failed');

    // Remove typing indicator and prepare real message bubble
    removeTypingIndicator();
    
    // Add empty message that we'll fill via streaming
    const msgId = 'msg-' + Date.now();
    state.chatHistory[state.activeFileId].push({
      id: msgId,
      role: 'assistant',
      content: '',
      sources: [],
      model: modelSelect.options[modelSelect.selectedIndex].text
    });
    
    // Force re-render to show empty bubble
    renderChatHistory();
    
    const reader = res.body.getReader();
    const decoder = new TextDecoder("utf-8");
    let currentHtmlId = `content-${msgId}`;
    
    // Wait until DOM updates
    await new Promise(r => setTimeout(r, 10));
    const contentEl = document.getElementById(currentHtmlId);
    
    let buffer = "";
    let isDone = false;
    let fullContent = "";
    
    while (!isDone) {
      const { done, value } = await reader.read();
      if (done) break;
      
      buffer += decoder.decode(value, { stream: true });
      const lines = buffer.split('\n');
      buffer = lines.pop(); // keep remainder in buffer
      
      for (const line of lines) {
        if (!line.trim()) continue;
        try {
          const data = JSON.parse(line);
          const historyMsg = state.chatHistory[state.activeFileId].find(m => m.id === msgId);
          
          if (data.type === 'sources') {
            historyMsg.sources = data.sources;
            // Immediate re-render to show sources
            renderChatHistory();
          } else if (data.type === 'chunk') {
            fullContent += data.content;
            historyMsg.content = fullContent;
            
            // Only update DOM directly to avoid flickering entire history view
            const updateEl = document.getElementById(`content-${msgId}`);
            if (updateEl) updateEl.innerHTML = marked.parse(fullContent);
            chatContainer.scrollTop = chatContainer.scrollHeight;
          } else if (data.type === 'error') {
            fullContent += "\\n\\n**Error**: " + data.content;
            historyMsg.content = fullContent;
            const updateEl = document.getElementById(`content-${msgId}`);
            if (updateEl) updateEl.innerHTML = marked.parse(fullContent);
            showToast('Chat failed while generating response', 'error');
          } else if (data.type === 'done') {
            isDone = true;
          }
        } catch (e) {}
      }
    }

    // Process any remaining buffered JSON line after stream closes
    if (buffer.trim()) {
      try {
        const data = JSON.parse(buffer);
        const historyMsg = state.chatHistory[state.activeFileId].find(m => m.id === msgId);
        if (data.type === 'chunk') {
          fullContent += data.content;
          historyMsg.content = fullContent;
          const updateEl = document.getElementById(`content-${msgId}`);
          if (updateEl) updateEl.innerHTML = marked.parse(fullContent);
        } else if (data.type === 'error') {
          fullContent += "\n\n**Error**: " + data.content;
          historyMsg.content = fullContent;
          const updateEl = document.getElementById(`content-${msgId}`);
          if (updateEl) updateEl.innerHTML = marked.parse(fullContent);
          showToast('Chat failed while generating response', 'error');
        } else if (data.type === 'sources') {
          historyMsg.sources = data.sources || [];
          renderChatHistory();
        }
      } catch (e) {}
    }
  } catch (err) {
    removeTypingIndicator();
    state.chatHistory[state.activeFileId].push({
      role: 'assistant',
      content: `⚠️ Error: ${err.message}`,
      sources: [],
    });
    showToast(err.message, 'error');
    renderChatHistory();
  } finally {
    state.isLoading = false;
  }
}

function renderChatHistory() {
  const history = state.chatHistory[state.activeFileId] || [];

  if (history.length === 0) {
    messagesEl.innerHTML = '';
    return;
  }

  messagesEl.innerHTML = history.map((msg, idx) => {
    if (msg.role === 'user') {
      return `
        <div class="message user">
          <div class="message-avatar">U</div>
          <div class="message-body">
            <div class="message-sender">You</div>
            <div class="message-content">${escapeHtml(msg.content)}</div>
          </div>
        </div>
      `;
    } else {
      const sourcesHtml = msg.sources && msg.sources.length > 0 ? renderSources(msg.sources, idx) : '';
      return `
        <div class="message assistant">
          <div class="message-avatar">AI</div>
          <div class="message-body">
            <div class="message-sender">${msg.model || 'AI'}</div>
            <div class="message-content" id="content-${msg.id || ''}">${msg.content ? marked.parse(msg.content) : '<div class="typing-indicator"><div class="typing-dot"></div><div class="typing-dot"></div><div class="typing-dot"></div></div>'}</div>
            ${sourcesHtml}
          </div>
        </div>
      `;
    }
  }).join('');

  // Scroll to bottom
  chatContainer.scrollTop = chatContainer.scrollHeight;
}

function renderSources(sources, msgIdx) {
  return `
    <div class="sources-section">
      <button class="sources-toggle" onclick="toggleSources(this, 'sources-${msgIdx}')">
        <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
          <polyline points="9,18 15,12 9,6"/>
        </svg>
        ${sources.length} source${sources.length > 1 ? 's' : ''} used
      </button>
      <div class="sources-list hidden" id="sources-${msgIdx}">
        ${sources.map((src, i) => `
          <div class="source-chip">
            <div class="source-chip-header">
              <span class="source-badge">Chunk ${src.chunk_index}</span>
              ${src.page ? `<span class="chunk-page">Page ${src.page}</span>` : ''}
              <span class="source-score">Score: ${src.score}</span>
            </div>
            <div>${escapeHtml(src.content)}</div>
          </div>
        `).join('')}
      </div>
    </div>
  `;
}

function toggleSources(btn, listId) {
  const list = document.getElementById(listId);
  btn.classList.toggle('open');
  list.classList.toggle('hidden');
}

function showTypingIndicator() {
  const el = document.createElement('div');
  el.id = 'typing-msg';
  el.className = 'message assistant';
  el.innerHTML = `
    <div class="message-avatar">AI</div>
    <div class="message-body">
      <div class="message-sender">${modelSelect.options[modelSelect.selectedIndex].text}</div>
      <div class="typing-indicator">
        <div class="typing-dot"></div>
        <div class="typing-dot"></div>
        <div class="typing-dot"></div>
      </div>
    </div>
  `;
  messagesEl.appendChild(el);
  chatContainer.scrollTop = chatContainer.scrollHeight;
}

function removeTypingIndicator() {
  const el = document.getElementById('typing-msg');
  if (el) el.remove();
}

function escapeHtml(text) {
  const div = document.createElement('div');
  div.textContent = text;
  return div.innerHTML;
}

// ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
//  Chunks Panel
// ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━

function setupChunksPanel() {
  chunksToggleBtn.addEventListener('click', toggleChunksPanel);
  closeChunksBtn.addEventListener('click', () => chunksPanel.classList.add('hidden'));
}

async function toggleChunksPanel() {
  if (!chunksPanel.classList.contains('hidden')) {
    chunksPanel.classList.add('hidden');
    return;
  }

  if (!state.activeFileId) return;

  // Load chunks
  try {
    const res = await fetch(`/api/chunks/${state.activeFileId}`);
    if (!res.ok) throw new Error('Failed to load chunks');

    const data = await res.json();
    const file = state.files.find(f => f.id === state.activeFileId);

    chunksInfo.innerHTML = `
      <div class="info-row"><span class="info-label">File:</span><span>${file?.filename || ''}</span></div>
      <div class="info-row"><span class="info-label">Total Chunks:</span><span>${data.total_chunks}</span></div>
      <div class="info-row"><span class="info-label">Strategy:</span><span>${file?.chunk_strategy || ''}</span></div>
    `;

    chunksList.innerHTML = data.chunks.map((chunk, i) => `
      <div class="chunk-card">
        <div class="chunk-card-header">
          <span class="chunk-index">Chunk ${i + 1}</span>
          ${chunk.metadata?.page ? `<span class="chunk-page">Page ${chunk.metadata.page}</span>` : ''}
        </div>
        <div class="chunk-text">${escapeHtml(chunk.content)}</div>
      </div>
    `).join('');

    chunksPanel.classList.remove('hidden');
  } catch (err) {
    showToast('Failed to load chunks', 'error');
  }
}

// ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
//  Sidebar Toggle
// ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━

function setupSidebar() {
  sidebarToggle.addEventListener('click', () => {
    sidebar.classList.toggle('collapsed');
  });

  mobileSidebarBtn.addEventListener('click', () => {
    sidebar.classList.toggle('open');
  });
}

// ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
//  Initialize
// ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━

async function init() {
  setupUpload();
  setupChat();
  setupChunksPanel();
  setupSidebar();
  await loadFiles();

  // Set initial model label
  activeModelLabel.textContent = modelSelect.options[modelSelect.selectedIndex].text;
}

init();
