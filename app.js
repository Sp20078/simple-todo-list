(function () {
  "use strict";

  const STORAGE_KEY = "simple-todo-list";
  const FILTERS = ["all", "open", "done"];

  const form = document.getElementById("todo-form");
  const input = document.getElementById("todo-input");
  const list = document.getElementById("todo-list");
  const emptyMessage = document.getElementById("empty-message");
  const counter = document.getElementById("counter");
  const clearCompletedButton = document.getElementById("clear-completed");
  const filterButtons = Array.prototype.slice.call(
    document.querySelectorAll(".filter")
  );

  let todos = loadTodos();
  let currentFilter = "all";
  let editingId = null;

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

  function setFilter(filter) {
    if (FILTERS.indexOf(filter) === -1) return;
    currentFilter = filter;
    editingId = null;
    render();
  }

  function addTodo(text) {
    const trimmed = text.trim();
    if (!trimmed) return;
    todos.push({ id: makeId(), text: trimmed, done: false });
    if (currentFilter === "done") currentFilter = "all";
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
    if (editingId === id) editingId = null;
    saveTodos();
    render();
  }

  function startEdit(id) {
    editingId = id;
    render();
  }

  function cancelEdit() {
    editingId = null;
    render();
  }

  function saveEdit(id, text) {
    const todo = todos.find(function (item) {
      return item.id === id;
    });
    if (!todo) return;
    const trimmed = text.trim();
    if (trimmed) todo.text = trimmed;
    editingId = null;
    saveTodos();
    render();
  }

  function clearCompleted() {
    todos = todos.filter(function (item) {
      return !item.done;
    });
    if (
      editingId !== null &&
      !todos.some(function (item) {
        return item.id === editingId;
      })
    ) {
      editingId = null;
    }
    saveTodos();
    render();
  }

  function visibleTodos() {
    return todos.filter(function (item) {
      if (currentFilter === "open") return !item.done;
      if (currentFilter === "done") return item.done;
      return true;
    });
  }

  function makeButton(className, text, label) {
    const button = document.createElement("button");
    button.type = "button";
    button.className = className;
    button.textContent = text;
    if (label) button.setAttribute("aria-label", label);
    return button;
  }

  function buildTodoItem(todo) {
    const item = document.createElement("li");
    item.className = "todo-item" + (todo.done ? " done" : "");

    if (editingId === todo.id) {
      item.className += " editing";

      const editInput = document.createElement("input");
      editInput.type = "text";
      editInput.className = "edit-input";
      editInput.value = todo.text;
      editInput.maxLength = 200;
      editInput.setAttribute("aria-label", "Edit task");
      editInput.addEventListener("keydown", function (event) {
        if (event.key === "Enter") {
          event.preventDefault();
          saveEdit(todo.id, editInput.value);
        } else if (event.key === "Escape") {
          event.preventDefault();
          cancelEdit();
        }
      });

      const saveButton = makeButton("save", "Save", "Save task");
      saveButton.addEventListener("click", function () {
        saveEdit(todo.id, editInput.value);
      });

      const cancelButton = makeButton("cancel", "Cancel", "Cancel edit");
      cancelButton.addEventListener("click", cancelEdit);

      item.appendChild(editInput);
      item.appendChild(saveButton);
      item.appendChild(cancelButton);

      return { element: item, editInput: editInput };
    }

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

    const editButton = makeButton("edit", "Edit", "Edit task: " + todo.text);
    editButton.addEventListener("click", function () {
      startEdit(todo.id);
    });

    const deleteButton = makeButton("delete", "\u00d7", "Delete task: " + todo.text);
    deleteButton.addEventListener("click", function () {
      removeTodo(todo.id);
    });

    item.appendChild(checkbox);
    item.appendChild(label);
    item.appendChild(editButton);
    item.appendChild(deleteButton);

    return { element: item, editInput: null };
  }

  function render() {
    list.innerHTML = "";

    filterButtons.forEach(function (button) {
      const active = button.getAttribute("data-filter") === currentFilter;
      button.classList.toggle("active", active);
      button.setAttribute("aria-pressed", active ? "true" : "false");
    });

    const shown = visibleTodos();
    let inputToFocus = null;

    shown.forEach(function (todo) {
      const built = buildTodoItem(todo);
      list.appendChild(built.element);
      if (built.editInput && editingId === todo.id) {
        inputToFocus = built.editInput;
      }
    });

    if (inputToFocus) {
      inputToFocus.focus();
      if (typeof inputToFocus.select === "function") inputToFocus.select();
    }

    if (todos.length === 0) {
      emptyMessage.textContent = "No tasks yet. Add one above.";
    } else {
      emptyMessage.textContent = "No tasks match this filter.";
    }
    emptyMessage.classList.toggle("hidden", shown.length > 0);

    const left = todos.filter(function (item) {
      return !item.done;
    }).length;
    const hasCompleted = todos.some(function (item) {
      return item.done;
    });

    counter.textContent = left + (left === 1 ? " task left" : " tasks left");
    clearCompletedButton.disabled = !hasCompleted;
  }

  form.addEventListener("submit", function (event) {
    event.preventDefault();
    addTodo(input.value);
    input.value = "";
    input.focus();
  });

  filterButtons.forEach(function (button) {
    button.addEventListener("click", function () {
      setFilter(button.getAttribute("data-filter"));
    });
  });

  clearCompletedButton.addEventListener("click", clearCompleted);

  render();
})();
