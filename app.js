const $ = id => document.getElementById(id);
const storage = window.localStorage;

function safeString(value) {
  return (value || '').toString().trim();
}

function saveData(key, value) {
  storage.setItem(key, JSON.stringify(value));
}

function readData(key, fallback) {
  try { return JSON.parse(storage.getItem(key) || 'null') || fallback; }
  catch (e) { return fallback; }
}

function toast(msg) { console.log(msg); }

const firebaseConfig = {
  apiKey: "YOUR_API_KEY",
  authDomain: "YOUR_PROJECT_ID.firebaseapp.com",
  projectId: "YOUR_PROJECT_ID",
  storageBucket: "YOUR_PROJECT_ID.appspot.com",
  messagingSenderId: "YOUR_SENDER_ID",
  appId: "YOUR_APP_ID"
};

let db = null;
let remoteEnabled = false;

function initFirebase() {
  try {
    if (!firebase.apps.length) {
      firebase.initializeApp(firebaseConfig);
    }
    db = firebase.firestore();
    remoteEnabled = true;
    $('firebaseStatus').textContent = 'Firebase 已初始化：远程同步已启用。';
  } catch (e) {
    remoteEnabled = false;
    $('firebaseStatus').textContent = 'Firebase 未初始化，请检查 Firebase 配置。' + (e.message ? ' 错误：' + e.message : '');
    console.warn('Firebase 初始化失败', e);
  }
}

function persistUserNames(current, partner) {
  saveData('currentUserName', current);
  saveData('currentPartnerName', partner);
}

function loadUserNames() {
  const current = readData('currentUserName', '');
  const partner = readData('currentPartnerName', '');
  if (current) $('yourName').value = current;
  if (partner) $('partnerName').value = partner;
}

function getCurrentAndPartner() {
  const current = safeString($('yourName').value);
  const partner = safeString($('partnerName').value);
  if (!current || !partner) {
    $('greetingOutput').textContent = '请先填写你的名字和对方名字。';
  } else {
    persistUserNames(current, partner);
  }
  return { current, partner };
}

function generateGreeting() {
  const { current, partner } = getCurrentAndPartner();
  if (!current || !partner) return;

  const text = safeString($('greetingInput').value);
  if (!text) {
    $('greetingOutput').textContent = '请输入一条问候消息再发送。';
    return;
  }

  const item = {
    from: current,
    to: partner,
    text,
    createdAt: new Date().toLocaleString()
  };
  const list = readData('greetingLogs', []);
  list.unshift(item);
  saveData('greetingLogs', list);

  if (remoteEnabled && db) {
    db.collection('coupleMessages').add({
      from: current,
      to: partner,
      text: text,
      createdAt: firebase.firestore.FieldValue.serverTimestamp()
    }).then(() => {
      $('greetingOutput').textContent = `已发送到远程：${partner}（本地也已写入）`;
    }).catch(err => {
      console.warn('远程保存失败', err);
      $('greetingOutput').textContent = `本地保存成功，远程保存失败：${err.message}`;
    });
  } else {
    $('greetingOutput').textContent = `本地保存成功，Firebase 未启用；请先配置 Firebase 后可跨端同步。`;
  }

  $('greetingInput').value = '';
}

function checkInbox() {
  const { current, partner } = getCurrentAndPartner();
  if (!current || !partner) return;

  const localList = readData('greetingLogs', []);
  const localInbox = localList.filter(item => item.to === current && item.from === partner);

  if (remoteEnabled && db) {
    db.collection('coupleMessages')
      .where('to', '==', current)
      .where('from', '==', partner)
      .orderBy('createdAt', 'desc')
      .limit(1)
      .get()
      .then(querySnap => {
        if (!querySnap.empty) {
          const doc = querySnap.docs[0].data();
          const serverText = doc.text;
          const time = doc.createdAt ? doc.createdAt.toDate().toLocaleString() : '未知时间';
          $('greetingOutput').textContent = `远程最新消息：${serverText}（${time}）`;
        } else if (localInbox.length) {
          const latest = localInbox[0];
          $('greetingOutput').textContent = `本地最新消息：${latest.text}（${latest.createdAt}）`;
        } else {
          $('greetingOutput').textContent = '当前没有从 TA 接收的消息。';
        }
      }).catch(err => {
        console.warn('远程读取失败', err);
        if (localInbox.length) {
          const latest = localInbox[0];
          $('greetingOutput').textContent = `本地最新消息：${latest.text}（${latest.createdAt}）`;
        } else {
          $('greetingOutput').textContent = '远程读取失败，且本地未找到消息。';
        }
      });
  } else {
    if (localInbox.length) {
      const latest = localInbox[0];
      $('greetingOutput').textContent = `本地最新消息：${latest.text}（${latest.createdAt}）`;
    } else {
      $('greetingOutput').textContent = '当前没有从 TA 接收的消息。';
    }
  }
}

function renderNotes() {
  const list = readData('coupleNotes', []);
  const container = $('notesList');
  if (!list.length) container.innerHTML = '<p class="muted">暂无记录，快写点共同回忆吧。</p>';
  else container.innerHTML = list.map((n, i) => `<div class="note-item"><strong>${n.at}</strong>：${n.text}</div>`).join('');
}

function addNote() {
  const text = safeString($('noteInput').value);
  if (!text) return;
  const list = readData('coupleNotes', []);
  list.unshift({ text, at: new Date().toLocaleString() });
  saveData('coupleNotes', list);
  $('noteInput').value = '';
  renderNotes();
}

function clearNotes() {
  if (!confirm('确认要清空所有记录本内容吗？')) return;
  saveData('coupleNotes', []);
  renderNotes();
}

const loveTemplates = {
  sweet: [
    '每次想到你，我都觉得世界变得柔软起来。',
    '你是我独一无二的幸运星，风雨也不怕。',
    '远程的距离只是数字，心跳却总能拉近。'
  ],
  poetic: [
    '你在我心里，是秋夜里最温暖的烛火。',
    '月亮靠近了星辰，我靠近了你。',
    '思念像阵风，带着花香穿越每一寸时空。'
  ],
  fun: [
    '你是我的甜筒，我想舔遍全世界。',
    '我们是距离与网速的双重测试冠军。',
    '每次心动都是网络延时后的包裹。'
  ]
};

function genLoveLine() {
  const style = $('loveStyle').value;
  const lines = loveTemplates[style] || loveTemplates.sweet;
  const text = lines[Math.floor(Math.random() * lines.length)];
  $('loveLineOutput').textContent = text;
}

function renderAnniversaries() {
  const list = readData('anniversaries', []);
  const container = $('anniversaryList');
  if (!list.length) {
    container.innerHTML = '<p class="muted">尚未设置纪念日，建议至少添加一个（例如：相识日、恋爱日）。</p>';
    $('anniversaryAlert').textContent = '';
    return;
  }
  const today = new Date();
  container.innerHTML = list.map(a => {
    const d = new Date(a.date);
    const nextYear = today.getFullYear() + (d < today ? 1 : 0);
    const nextDate = new Date(`${nextYear}-${a.date.slice(5)}`);
    const diff = Math.ceil((nextDate - today) / 86400000);
    return `<div class="note-item"><strong>${a.name}</strong>：${a.date}（距下个纪念日还剩 ${diff} 天）</div>`;
  }).join('');

  const upcoming = list
    .map(a => {
      const d = new Date(`${today.getFullYear()}-${a.date.slice(5)}`);
      if (d < today) d.setFullYear(d.getFullYear() + 1);
      return { ...a, nextDiff: Math.ceil((d - today) / 86400000) };
    })
    .sort((a, b) => a.nextDiff - b.nextDiff)[0];

  if (upcoming?.nextDiff !== undefined) {
    if (upcoming.nextDiff <= 0) {
      $('anniversaryAlert').textContent = `🎉 今天就是 ${upcoming.name}，记得给对方送惊喜噢！`;
    } else if (upcoming.nextDiff <= 7) {
      $('anniversaryAlert').textContent = `⏰ ${upcoming.name} 还有 ${upcoming.nextDiff} 天，提前准备你的浪漫。`;
    } else {
      $('anniversaryAlert').textContent = `💗 下一个纪念日 ${upcoming.name} 还有 ${upcoming.nextDiff} 天。`;
    }
  }
}

function saveAnniversary() {
  const name = safeString($('anniversaryName').value);
  const date = $('anniversaryDate').value;
  if (!name || !date) {
    alert('请输入纪念日名称和日期。');
    return;
  }
  const arr = readData('anniversaries', []);
  const exist = arr.find(item => item.name === name);
  if (exist) {
    exist.date = date;
  } else {
    arr.push({ name, date });
  }
  saveData('anniversaries', arr);
  $('anniversaryName').value = '';
  $('anniversaryDate').value = '';
  renderAnniversaries();
  toast('纪念日已保存');
}

function init() {
  initFirebase();
  loadUserNames();

  $('sendGreetingBtn').addEventListener('click', generateGreeting);
  $('checkInboundBtn').addEventListener('click', checkInbox);
  $('addNoteBtn').addEventListener('click', addNote);
  $('clearNotesBtn').addEventListener('click', clearNotes);
  $('genLoveLineBtn').addEventListener('click', genLoveLine);
  $('saveAnniversaryBtn').addEventListener('click', saveAnniversary);

  renderNotes();
  renderAnniversaries();

  setInterval(renderAnniversaries, 1000 * 60 * 60); // 每小时更新一次提醒
}

init();
