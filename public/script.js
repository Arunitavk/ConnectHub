const socket = io();
const loginSection = document.getElementById('loginSection');
const registerSection = document.getElementById('registerSection');
const chatSection = document.getElementById('chatSection');
const loginForm = document.getElementById('loginForm');
const registerForm = document.getElementById('registerForm');
const messageForm = document.getElementById('messageForm');
const userList = document.getElementById('userList');
const messagesContainer = document.getElementById('messages');
const messageInput = document.getElementById('messageInput');
const chatTitle = document.getElementById('chatTitle');
const logoutButton = document.getElementById('logoutButton');
const showRegisterButton = document.getElementById('showRegisterButton');
const backToLoginButton = document.getElementById('backToLoginButton');

let currentUser = '';
let currentChat = '';

function showLogin() {
  loginSection.classList.add('active');
  registerSection.classList.remove('active');
  registerSection.hidden = true;
  chatSection.hidden = true;
}

function showRegister() {
  loginSection.classList.remove('active');
  registerSection.classList.add('active');
  registerSection.hidden = false;
  chatSection.hidden = true;
}

function showChat() {
  loginSection.classList.remove('active');
  registerSection.classList.remove('active');
  registerSection.hidden = true;
  chatSection.hidden = false;
}

function addMessage(msg) {
  const item = document.createElement('div');
  item.className = `message ${msg.sender === currentUser ? 'mine' : 'other'}`;

  const sender = document.createElement('small');
  sender.textContent = msg.sender;

  const text = document.createElement('div');
  text.textContent = msg.message;

  item.appendChild(sender);
  item.appendChild(text);
  messagesContainer.appendChild(item);
  messagesContainer.scrollTop = messagesContainer.scrollHeight;
}

async function loadUsers() {
  const response = await fetch('/user');
  const users = await response.json();

  userList.innerHTML = '';

  users.forEach((user) => {
    if (user.username === currentUser) {
      return;
    }

    const li = document.createElement('li');
    const button = document.createElement('button');
    button.type = 'button';
    button.textContent = user.username;

    button.addEventListener('click', async () => {
      currentChat = user.username;
      chatTitle.textContent = currentChat;
      document.querySelectorAll('.user-list button').forEach((btn) => btn.classList.remove('active'));
      button.classList.add('active');
      await loadMessages(currentChat);
    });

    li.appendChild(button);
    userList.appendChild(li);
  });
}

async function loadMessages(receiver) {
  messagesContainer.innerHTML = '';

  const response = await fetch(`/receive?sender=${encodeURIComponent(currentUser)}&receiver=${encodeURIComponent(receiver)}`);
  const data = await response.json();

  data.sort((a, b) => new Date(a.createdAt || 0) - new Date(b.createdAt || 0));

  data.forEach(addMessage);
}

loginForm.addEventListener('submit', async (event) => {
  event.preventDefault();

  const username = document.getElementById('username').value.trim();
  const password = document.getElementById('password').value;

  const response = await fetch('/login', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ username, password }),
  });

  const result = await response.json();

  if (!response.ok) {
    alert(result.error || 'Login failed');
    return;
  }

  currentUser = username;
  socket.emit('join', username);
  showChat();
  chatTitle.textContent = 'Select a user';
  loadUsers();
});

registerForm.addEventListener('submit', async (event) => {
  event.preventDefault();

  const username = document.getElementById('registerUsername').value.trim();
  const password = document.getElementById('registerPassword').value;

  const response = await fetch('/register', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ username, password }),
  });

  const result = await response.json();

  if (!response.ok) {
    alert(result.error || 'Registration failed');
    return;
  }

  alert(result.message || 'Registration successful');
  registerForm.reset();
  showLogin();
});

showRegisterButton.addEventListener('click', () => {
  showRegister();
});

backToLoginButton.addEventListener('click', () => {
  showLogin();
});

messageForm.addEventListener('submit', async (event) => {
  event.preventDefault();

  const receiver = currentChat;
  const message = messageInput.value.trim();

  if (!receiver) {
    alert('Please select a user from the contact list');
    return;
  }

  if (!message) {
    return;
  }

  const response = await fetch('/send', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ sender: currentUser, receiver, message }),
  });

  const result = await response.json();

  if (!response.ok) {
    alert(result.error || 'Unable to send message');
    return;
  }

  messageInput.value = '';
  await loadMessages(receiver);
  addMessage(result);
});

logoutButton.addEventListener('click', () => {
  currentUser = '';
  currentChat = '';
  messagesContainer.innerHTML = '';
  recipientInput.value = '';
  chatTitle.textContent = 'Select a user';
  showLogin();
});

socket.on('message', (msg) => {
  if (msg.receiver === currentUser && msg.sender === currentChat) {
    addMessage(msg);
  }
});

showLogin();
