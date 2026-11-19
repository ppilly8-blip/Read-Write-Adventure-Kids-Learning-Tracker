(() => {
  "use strict";

  const STORAGE_KEY = "read-write-adventure-v2";
  const LEGACY_STORAGE_KEY = "read-write-adventure-v1";
  const MESSAGES = ["Amazing!", "Great job!", "Keep going! 🚀"];
  const CONFETTI = ["⭐", "🎉", "✨", "📚", "✏️", "🌟"];
  const AVATARS = ["🦊", "🐼", "🦁", "🐸", "🐙", "🦄", "🐯", "🐵"];
  const BADGES = [
    { id: "10", stars: 10, icon: "🐛", name: "Bookworm" },
    { id: "25", stars: 25, icon: "🧭", name: "Explorer" },
    { id: "50", stars: 50, icon: "🦉", name: "Wise Owl" },
    { id: "100", stars: 100, icon: "🦸", name: "Reading Hero" },
    { id: "250", stars: 250, icon: "🧙", name: "Word Wizard" },
  ];
  const DEFAULT_TASKS = [
    { id: "t1", text: "Read for 10 minutes", type: "read" },
    { id: "t2", text: "Read a page out loud", type: "read" },
    { id: "t3", text: "Write one sentence", type: "write" },
    { id: "t4", text: "Write 3 new words", type: "write" },
  ];
  const DEFAULT_WORDS = ["the", "and", "said", "was", "they", "friend", "because", "little", "again", "through"];
  const $ = (id) => document.getElementById(id);
  const els = {
    profileBar: $("profileBar"),
    nameBtn: $("nameBtn"),
    starCount: $("starCount"),
    starCard: document.querySelector(".star-card"),
    taskList: $("taskList"),
    addForm: $("addForm"),
    newTask: $("newTask"),
    newType: $("newType"),
    bigWord: $("bigWord"),
    hearBtn: $("hearBtn"),
    nextWordBtn: $("nextWordBtn"),
    wordList: $("wordList"),
    wordForm: $("wordForm"),
    newWord: $("newWord"),
    chart: $("chart"),
    weekTotal: $("weekTotal"),
    badgeGrid: $("badgeGrid"),
    nextBadge: $("nextBadge"),
    installBtn: $("installBtn"),
    soundBtn: $("soundBtn"),
    deleteProfileBtn: $("deleteProfileBtn"),
    resetBtn: $("resetBtn"),
    celebrate: $("celebrate"),
    celebrateEmoji: $("celebrateEmoji"),
    celebrateMsg: $("celebrateMsg"),
    status: $("status"),
  };

  const dateKey = (date = new Date()) => (
    `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}-${String(date.getDate()).padStart(2, "0")}`
  );
  const pick = (items) => items[Math.floor(Math.random() * items.length)];
  const makeId = (prefix) => `${prefix}-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
  const cloneTasks = () => DEFAULT_TASKS.map((task) => ({ ...task }));

  function createProfile(name = "", avatar = AVATARS[0]) {
    return {
      id: makeId("profile"),
      name,
      avatar,
      stars: 0,
      tasks: cloneTasks(),
      done: {},
      daily: {},
      badges: [],
      words: [...DEFAULT_WORDS],
    };
  }

  function normalizeProfile(profile) {
    const tasks = Array.isArray(profile.tasks)
      ? profile.tasks.filter((task) => task && typeof task.id === "string"
        && typeof task.text === "string" && task.text.trim()
        && (task.type === "read" || task.type === "write"))
        .map((task) => ({ id: task.id, text: task.text.trim().slice(0, 60), type: task.type }))
      : cloneTasks();
    const done = profile.done && typeof profile.done === "object" && !Array.isArray(profile.done)
      ? Object.fromEntries(Object.entries(profile.done)
        .filter(([, ids]) => Array.isArray(ids))
        .map(([date, ids]) => [date, [...new Set(ids.filter((id) => typeof id === "string"))]]))
      : {};
    const daily = profile.daily && typeof profile.daily === "object" && !Array.isArray(profile.daily)
      ? Object.fromEntries(Object.entries(profile.daily)
        .filter(([date, count]) => /^\d{4}-\d{2}-\d{2}$/.test(date)
          && Number.isFinite(Number(count)) && Number(count) >= 0)
        .map(([date, count]) => [date, Math.floor(Number(count))]))
      : {};
    const stars = Number(profile.stars);
    const words = Array.isArray(profile.words)
      ? [...new Set(profile.words.filter((word) => typeof word === "string" && word.trim())
        .map((word) => word.trim().slice(0, 30).toLowerCase()))]
      : [...DEFAULT_WORDS];

    return {
      id: typeof profile.id === "string" && profile.id ? profile.id : makeId("profile"),
      name: typeof profile.name === "string" ? profile.name.trim().slice(0, 20) : "",
      avatar: AVATARS.includes(profile.avatar) ? profile.avatar : AVATARS[0],
      stars: Number.isFinite(stars) && stars > 0 ? Math.floor(stars) : 0,
      tasks,
      done,
      daily,
      badges: Array.isArray(profile.badges)
        ? [...new Set(profile.badges.filter((badge) => BADGES.some((item) => item.id === badge)))]
        : [],
      words,
    };
  }

  function migrateLegacy(legacy) {
    if (!legacy || typeof legacy !== "object" || Array.isArray(legacy)) return null;
    const profile = normalizeProfile({ ...legacy, id: makeId("profile"), avatar: AVATARS[0] });
    for (const [date, ids] of Object.entries(profile.done)) {
      profile.daily[date] = Math.max(profile.daily[date] || 0, ids.length);
    }
    profile.badges = BADGES.filter((badge) => profile.stars >= badge.stars).map((badge) => badge.id);
    return { profiles: [profile], activeId: profile.id, sound: true };
  }

  function freshState() {
    const profile = createProfile();
    return { profiles: [profile], activeId: profile.id, sound: true };
  }

  function loadState() {
    try {
      const current = localStorage.getItem(STORAGE_KEY);
      if (current) {
        const saved = JSON.parse(current);
        if (saved && Array.isArray(saved.profiles) && saved.profiles.length) {
          const profiles = saved.profiles
            .filter((profile) => profile && typeof profile === "object")
            .map(normalizeProfile);
          if (profiles.length) {
            const activeId = profiles.some((profile) => profile.id === saved.activeId)
              ? saved.activeId
              : profiles[0].id;
            return { state: { profiles, activeId, sound: saved.sound !== false }, migrated: false };
          }
        }
      }
    } catch (error) {
      console.error("Could not load saved profiles.", error);
      els.status.textContent = "Saved progress could not be read. A fresh tracker is ready.";
    }

    try {
      const legacy = localStorage.getItem(LEGACY_STORAGE_KEY);
      if (legacy) {
        const migrated = migrateLegacy(JSON.parse(legacy));
        if (migrated) return { state: migrated, migrated: true };
      }
    } catch (error) {
      console.error("Could not migrate older saved progress.", error);
      els.status.textContent = "Older progress could not be migrated. A fresh tracker is ready.";
    }

    const state = freshState();
    return { state, migrated: true };
  }

  const loaded = loadState();
  let state = loaded.state;
  let practiceWord = "";
  let audioContext;
  let audioWarningShown = false;
  let celebrationTimer;
  let deferredInstallPrompt;

  const currentProfile = () => (
    state.profiles.find((profile) => profile.id === state.activeId) || state.profiles[0]
  );

  function save() {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
      els.status.textContent = "";
      return true;
    } catch (error) {
      console.error("Could not save progress.", error);
      els.status.textContent = "Progress could not be saved on this device.";
      return false;
    }
  }

  function doneToday(profile) {
    const date = dateKey();
    if (!Array.isArray(profile.done[date])) profile.done[date] = [];
    return profile.done[date];
  }

  function renderProfiles() {
    els.profileBar.replaceChildren();
    state.profiles.forEach((profile) => {
      const button = document.createElement("button");
      button.type = "button";
      button.className = `profile-chip${profile.id === state.activeId ? " active" : ""}`;
      button.textContent = `${profile.avatar} ${profile.name || "New kid"}`;
      button.setAttribute("aria-pressed", String(profile.id === state.activeId));
      button.addEventListener("click", () => {
        state.activeId = profile.id;
        practiceWord = "";
        save();
        render();
      });
      els.profileBar.append(button);
    });

    const addButton = document.createElement("button");
    addButton.type = "button";
    addButton.className = "profile-chip";
    addButton.textContent = "➕";
    addButton.setAttribute("aria-label", "Add a child profile");
    addButton.addEventListener("click", addProfile);
    els.profileBar.append(addButton);
  }

  function renderHeader() {
    const profile = currentProfile();
    els.nameBtn.textContent = profile.name
      ? `${profile.avatar} Hi, ${profile.name}!`
      : "✏️ Tap here to set your name";
    els.starCount.textContent = String(profile.stars);
    els.soundBtn.textContent = state.sound ? "🔔 Sound: on" : "🔕 Sound: off";
    els.deleteProfileBtn.hidden = state.profiles.length < 2;
  }

  function makeIconButton(label, emoji, onClick) {
    const button = document.createElement("button");
    button.type = "button";
    button.className = "icon-btn";
    button.textContent = emoji;
    button.setAttribute("aria-label", label);
    button.addEventListener("click", onClick);
    return button;
  }

  function renderTasks() {
    const profile = currentProfile();
    const done = doneToday(profile);
    els.taskList.replaceChildren();

    profile.tasks.forEach((task) => {
      const isDone = done.includes(task.id);
      const item = document.createElement("li");
      item.className = "task-row";

      const taskButton = document.createElement("button");
      taskButton.type = "button";
      taskButton.className = `task ${task.type}${isDone ? " done" : ""}`;
      taskButton.setAttribute("aria-pressed", String(isDone));

      const check = document.createElement("span");
      check.className = "task-check";
      check.setAttribute("aria-hidden", "true");
      check.textContent = isDone ? "✅" : task.type === "read" ? "📖" : "✏️";
      const text = document.createElement("span");
      text.className = "task-text";
      text.textContent = task.text;
      const reward = document.createElement("span");
      reward.className = "task-reward";
      reward.setAttribute("aria-hidden", "true");
      reward.textContent = "⭐";

      taskButton.append(check, text, reward);
      taskButton.addEventListener("click", () => toggleTask(task.id));
      item.append(
        taskButton,
        makeIconButton(`Read aloud: ${task.text}`, "🔊", () => speak(task.text)),
        makeIconButton(`Delete mission: ${task.text}`, "🗑️", () => deleteTask(task.id)),
      );
      els.taskList.append(item);
    });
  }

  function renderWords() {
    const profile = currentProfile();
    if (!profile.words.includes(practiceWord)) practiceWord = profile.words[0] || "";
    els.bigWord.textContent = practiceWord || "Add a word below ⬇️";
    els.hearBtn.disabled = !practiceWord;
    els.nextWordBtn.disabled = !profile.words.length;
    els.wordList.replaceChildren();

    profile.words.forEach((word) => {
      const item = document.createElement("li");
      item.className = "word-chip";
      const sayButton = document.createElement("button");
      sayButton.type = "button";
      sayButton.className = "say";
      sayButton.textContent = `🔊 ${word}`;
      sayButton.addEventListener("click", () => {
        practiceWord = word;
        els.bigWord.textContent = word;
        speak(word);
      });
      const removeButton = document.createElement("button");
      removeButton.type = "button";
      removeButton.className = "rm";
      removeButton.textContent = "✕";
      removeButton.setAttribute("aria-label", `Remove word: ${word}`);
      removeButton.addEventListener("click", () => {
        profile.words = profile.words.filter((itemWord) => itemWord !== word);
        if (practiceWord === word) practiceWord = "";
        save();
        renderWords();
      });
      item.append(sayButton, removeButton);
      els.wordList.append(item);
    });
  }

  function renderProgress() {
    const profile = currentProfile();
    const days = [];
    for (let offset = 6; offset >= 0; offset -= 1) {
      const date = new Date();
      date.setDate(date.getDate() - offset);
      days.push({
        key: dateKey(date),
        label: date.toLocaleDateString(undefined, { weekday: "short" }),
        count: profile.daily[dateKey(date)] || 0,
        today: offset === 0,
      });
    }
    const max = Math.max(1, ...days.map((day) => day.count));
    const total = days.reduce((sum, day) => sum + day.count, 0);
    els.chart.replaceChildren();
    els.chart.setAttribute(
      "aria-label",
      `Stars in the last 7 days: ${days.map((day) => `${day.label} ${day.count}`).join(", ")}`,
    );

    days.forEach((day) => {
      const column = document.createElement("div");
      column.className = `chart-col${day.today ? " today" : ""}`;
      const value = document.createElement("div");
      value.className = "chart-val";
      value.textContent = day.count ? String(day.count) : "0";
      const track = document.createElement("div");
      track.className = "chart-track";
      const bar = document.createElement("div");
      bar.className = "chart-bar";
      bar.style.height = day.count ? `${Math.max(4, (day.count / max) * 100)}%` : "4px";
      if (!day.count) bar.style.opacity = ".25";
      track.append(bar);
      const label = document.createElement("div");
      label.className = "chart-label";
      label.textContent = day.label;
      column.append(value, track, label);
      els.chart.append(column);
    });
    els.weekTotal.textContent = `${total} ⭐ in the last 7 days`;

    els.badgeGrid.replaceChildren();
    BADGES.forEach((badge) => {
      const earned = profile.badges.includes(badge.id);
      const card = document.createElement("div");
      card.className = `badge${earned ? "" : " locked"}`;
      const icon = document.createElement("div");
      icon.className = "badge-icon";
      icon.textContent = earned ? badge.icon : "🔒";
      const name = document.createElement("div");
      name.className = "badge-name";
      name.textContent = badge.name;
      const requirement = document.createElement("div");
      requirement.className = "badge-req";
      requirement.textContent = `${badge.stars} stars`;
      card.append(icon, name, requirement);
      els.badgeGrid.append(card);
    });

    const next = BADGES.find((badge) => !profile.badges.includes(badge.id));
    els.nextBadge.textContent = next
      ? `${Math.max(0, next.stars - profile.stars)} more ⭐ to earn ${next.icon} ${next.name}!`
      : "You earned every badge! 🏆";
  }

  function render() {
    renderProfiles();
    renderHeader();
    renderTasks();
    renderWords();
    renderProgress();
  }

  function bump() {
    els.starCard.classList.remove("pop");
    void els.starCard.offsetWidth;
    els.starCard.classList.add("pop");
  }

  function playSound(kind) {
    if (!state.sound) return;
    const AudioContextClass = window.AudioContext || window.webkitAudioContext;
    if (!AudioContextClass) {
      if (!audioWarningShown) {
        els.status.textContent = "Sound effects aren't supported by this browser.";
        audioWarningShown = true;
      }
      return;
    }

    try {
      audioContext ||= new AudioContextClass();
      if (audioContext.state === "suspended") {
        audioContext.resume().catch((error) => {
          console.error("Could not resume sound effects.", error);
        });
      }
      const notes = {
        star: [[660, 0, .12], [880, .1, .2]],
        undo: [[440, 0, .1], [330, .09, .16]],
        badge: [[523, 0, .15], [659, .13, .15], [784, .26, .15], [1047, .39, .4]],
      };
      notes[kind].forEach(([frequency, start, duration]) => {
        const oscillator = audioContext.createOscillator();
        const gain = audioContext.createGain();
        const time = audioContext.currentTime + start;
        oscillator.type = "triangle";
        oscillator.frequency.value = frequency;
        gain.gain.setValueAtTime(.15, time);
        gain.gain.exponentialRampToValueAtTime(.001, time + duration);
        oscillator.connect(gain).connect(audioContext.destination);
        oscillator.start(time);
        oscillator.stop(time + duration);
      });
    } catch (error) {
      console.error("Could not play sound effects.", error);
      els.status.textContent = "Sound effects couldn't be played on this device.";
    }
  }

  function speak(text) {
    if (!("speechSynthesis" in window) || !("SpeechSynthesisUtterance" in window)) {
      els.status.textContent = "Read-aloud isn't supported by this browser.";
      return;
    }
    window.speechSynthesis.cancel();
    const utterance = new SpeechSynthesisUtterance(text);
    utterance.lang = "en-US";
    utterance.rate = .8;
    window.speechSynthesis.speak(utterance);
  }

  function celebrate(message, emoji, sound, duration) {
    els.celebrateMsg.textContent = message;
    els.celebrateEmoji.textContent = emoji;
    els.celebrate.hidden = false;
    clearTimeout(celebrationTimer);
    celebrationTimer = setTimeout(() => { els.celebrate.hidden = true; }, duration);
    playSound(sound);

    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const count = sound === "badge" ? 48 : 24;
    for (let index = 0; index < count; index += 1) {
      const confetti = document.createElement("span");
      confetti.className = "confetti";
      confetti.textContent = pick(CONFETTI);
      confetti.setAttribute("aria-hidden", "true");
      confetti.style.left = `${Math.random() * 100}vw`;
      confetti.style.animationDuration = `${1.5 + Math.random() * 1.5}s`;
      document.body.append(confetti);
      setTimeout(() => confetti.remove(), 3200);
    }
  }

  function toggleTask(id) {
    const profile = currentProfile();
    const done = doneToday(profile);
    const index = done.indexOf(id);
    const date = dateKey();
    if (index === -1) {
      done.push(id);
      profile.stars += 1;
      profile.daily[date] = (profile.daily[date] || 0) + 1;
      const badge = BADGES.find((item) => profile.stars >= item.stars && !profile.badges.includes(item.id));
      if (badge) {
        profile.badges.push(badge.id);
        celebrate(`New badge: ${badge.name}!`, badge.icon, "badge", 2600);
      } else {
        celebrate(pick(MESSAGES), "🎉", "star", 1400);
      }
    } else {
      done.splice(index, 1);
      profile.stars = Math.max(0, profile.stars - 1);
      profile.daily[date] = Math.max(0, (profile.daily[date] || 0) - 1);
      playSound("undo");
    }
    save();
    render();
    bump();
  }

  function deleteTask(id) {
    if (!window.confirm("Delete this mission?")) return;
    const profile = currentProfile();
    profile.tasks = profile.tasks.filter((task) => task.id !== id);
    save();
    renderTasks();
  }

  function addProfile() {
    const name = window.prompt("What's the new child's name?");
    if (name === null) return;
    const used = state.profiles.map((profile) => profile.avatar);
    const avatar = AVATARS.find((item) => !used.includes(item)) || pick(AVATARS);
    const profile = createProfile(name.trim().slice(0, 20), avatar);
    state.profiles.push(profile);
    state.activeId = profile.id;
    practiceWord = "";
    save();
    render();
  }

  function switchTab(tab) {
    document.querySelectorAll(".tab").forEach((button) => {
      const selected = button === tab;
      button.classList.toggle("active", selected);
      button.setAttribute("aria-selected", String(selected));
      button.tabIndex = selected ? 0 : -1;
    });
    document.querySelectorAll(".panel").forEach((panel) => {
      panel.hidden = panel.id !== `panel-${tab.dataset.tab}`;
    });
  }

  els.nameBtn.addEventListener("click", () => {
    const profile = currentProfile();
    const name = window.prompt("What's your name?", profile.name);
    if (name === null) return;
    profile.name = name.trim().slice(0, 20);
    save();
    renderProfiles();
    renderHeader();
  });

  els.addForm.addEventListener("submit", (event) => {
    event.preventDefault();
    const text = els.newTask.value.trim().slice(0, 60);
    if (!text) return;
    currentProfile().tasks.push({
      id: makeId("task"),
      text,
      type: els.newType.value === "write" ? "write" : "read",
    });
    els.newTask.value = "";
    save();
    renderTasks();
    els.newTask.focus();
  });

  els.wordForm.addEventListener("submit", (event) => {
    event.preventDefault();
    const word = els.newWord.value.trim().slice(0, 30).toLowerCase();
    if (!word) return;
    const profile = currentProfile();
    if (!profile.words.includes(word)) profile.words.push(word);
    practiceWord = word;
    els.newWord.value = "";
    save();
    renderWords();
    speak(word);
  });

  els.hearBtn.addEventListener("click", () => {
    if (practiceWord) speak(practiceWord);
  });

  els.nextWordBtn.addEventListener("click", () => {
    const words = currentProfile().words;
    if (!words.length) return;
    const choices = words.length > 1 ? words.filter((word) => word !== practiceWord) : words;
    practiceWord = pick(choices);
    els.bigWord.textContent = practiceWord;
    speak(practiceWord);
  });

  document.querySelectorAll(".tab").forEach((tab) => {
    tab.addEventListener("click", () => switchTab(tab));
    tab.addEventListener("keydown", (event) => {
      const tabs = [...document.querySelectorAll(".tab")];
      let nextIndex = tabs.indexOf(tab);
      if (event.key === "ArrowRight") nextIndex = (nextIndex + 1) % tabs.length;
      else if (event.key === "ArrowLeft") nextIndex = (nextIndex - 1 + tabs.length) % tabs.length;
      else if (event.key === "Home") nextIndex = 0;
      else if (event.key === "End") nextIndex = tabs.length - 1;
      else return;
      event.preventDefault();
      tabs[nextIndex].focus();
      switchTab(tabs[nextIndex]);
    });
  });

  els.soundBtn.addEventListener("click", () => {
    state.sound = !state.sound;
    save();
    renderHeader();
    if (state.sound) playSound("star");
  });

  els.deleteProfileBtn.addEventListener("click", () => {
    if (state.profiles.length < 2) return;
    const profile = currentProfile();
    if (!window.confirm(`Delete ${profile.name || "this profile"} and all their stars? This can't be undone.`)) return;
    state.profiles = state.profiles.filter((item) => item.id !== profile.id);
    state.activeId = state.profiles[0].id;
    practiceWord = "";
    save();
    render();
  });

  els.resetBtn.addEventListener("click", () => {
    if (!window.confirm("Reset stars, badges and missions for this profile? This can't be undone.")) return;
    const profile = currentProfile();
    const freshProfile = createProfile(profile.name, profile.avatar);
    freshProfile.id = profile.id;
    Object.assign(profile, freshProfile);
    practiceWord = "";
    save();
    render();
  });

  window.addEventListener("beforeinstallprompt", (event) => {
    event.preventDefault();
    deferredInstallPrompt = event;
    els.installBtn.hidden = false;
  });
  els.installBtn.addEventListener("click", async () => {
    if (!deferredInstallPrompt) return;
    try {
      await deferredInstallPrompt.prompt();
      await deferredInstallPrompt.userChoice;
    } catch (error) {
      console.error("Could not start app installation.", error);
      els.status.textContent = "The app couldn't be installed from this browser.";
    } finally {
      deferredInstallPrompt = null;
      els.installBtn.hidden = true;
    }
  });
  window.addEventListener("appinstalled", () => { els.installBtn.hidden = true; });

  if ("serviceWorker" in navigator) {
    window.addEventListener("load", () => {
      navigator.serviceWorker.register("./sw.js").catch((error) => {
        console.error("Could not register the offline app.", error);
      });
    });
  }

  if (loaded.migrated) save();
  render();
})();
