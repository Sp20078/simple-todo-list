(function () {
  "use strict";

  const STORAGE_KEY = "simple-todo-list";

  const form = document.getElementById("todo-form");
  const input = document.getElementById("todo-input");
  const list = document.getElementById("todo-list");
  const emptyMessage = document.getElementById("empty-message");
  const counter = document.getElementById("counter");
  const clearCompletedButton = document.getElementById("clear-completed");

  let todos = loadTodos();

  function loadTodos() {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      const parsed = raw ? JSON.parse(raw) : [];
      return Array.isArray(parsed) ? parsed : [];
    } catch (error) {
      return [];
    }
  }

  function saveTodos() {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(todos));
    } catch (error) {
      // Storage can fail (for example in private mode). The app still works for this session.
    }
  }

  function makeId() {
    return Date.now().toString(36) + Math.random().toString(36).slice(2, 8);
  }

  function addTodo(text) {
    const trimmed = text.trim();
    if (!trimmed) return;
    todos.push({ id: makeId(), text: trimmed, done: false });
    saveTodos();
    render();
  }

  function toggleTodo(id) {
    const todo = todos.find(function (item) {
      return item.id === id;
    });
    if (!todo) return;
    todo.done = !todo.done;
    saveTodos();
    render();
  }

  function removeTodo(id) {
    todos = todos.filter(function (item) {
      return item.id !== id;
    });
    saveTodos();
    render();
  }

  function clearCompleted() {
    todos = todos.filter(function (item) {
      return !item.done;
    });
    saveTodos();
    render();
  }

  function render() {
    list.innerHTML = "";

    todos.forEach(function (todo) {
      const item = document.createElement("li");
      item.className = "todo-item" + (todo.done ? " done" : "");

      const checkbox = document.createElement("input");
      checkbox.type = "checkbox";
      checkbox.checked = todo.done;
      checkbox.setAttribute("aria-label", "Mark task done: " + todo.text);
      checkbox.addEventListener("change", function () {
        toggleTodo(todo.id);
      });

      const label = document.createElement("span");
      label.className = "label";
      label.textContent = todo.text;
      label.addEventListener("click", function () {
        toggleTodo(todo.id);
      });

      const deleteButton = document.createElement("button");
      deleteButton.type = "button";
      deleteButton.className = "delete";
      deleteButton.setAttribute("aria-label", "Delete task: " + todo.text);
      deleteButton.textContent = "\u00d7";
      deleteButton.addEventListener("click", function () {
        removeTodo(todo.id);
      });

      item.appendChild(checkbox);
      item.appendChild(label);
      item.appendChild(deleteButton);
      list.appendChild(item);
    });

    const left = todos.filter(function (item) {
      return !item.done;
    }).length;
    const hasCompleted = todos.some(function (item) {
      return item.done;
    });

    emptyMessage.classList.toggle("hidden", todos.length > 0);
    counter.textContent = left + (left === 1 ? " task left" : " tasks left");
    clearCompletedButton.disabled = !hasCompleted;
  }

  form.addEventListener("submit", function (event) {
    event.preventDefault();
    addTodo(input.value);
    input.value = "";
    input.focus();
  });

  clearCompletedButton.addEventListener("click", clearCompleted);

  render();
})();
