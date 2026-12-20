"use strict";

const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const vm = require("node:vm");

const APP_PATH = path.join(__dirname, "..", "app.js");
const APP_CODE = fs.readFileSync(APP_PATH, "utf8");

class ClassList {
  constructor() {
    this.set = new Set();
  }
  add(name) {
    this.set.add(name);
  }
  contains(name) {
    return this.set.has(name);
  }
  toggle(name, force) {
    if (force === undefined) {
      this.set.has(name) ? this.set.delete(name) : this.set.add(name);
    } else if (force) {
      this.set.add(name);
    } else {
      this.set.delete(name);
    }
  }
}

class Element {
  constructor(tag) {
    this.tag = tag;
    this.children = [];
    this.listeners = {};
    this.attrs = {};
    this.classList = new ClassList();
    this.className = "";
    this.textContent = "";
    this.value = "";
    this.type = "";
    this.checked = false;
    this.disabled = false;
    this.focused = false;
  }
  set innerHTML(value) {
    if (value === "") this.children = [];
  }
  appendChild(child) {
    this.children.push(child);
    return child;
  }
  setAttribute(name, value) {
    this.attrs[name] = String(value);
  }
  getAttribute(name) {
    return name in this.attrs ? this.attrs[name] : null;
  }
  addEventListener(type, fn) {
    (this.listeners[type] = this.listeners[type] || []).push(fn);
  }
  dispatch(type, event = {}) {
    const e = { preventDefault() {}, ...event };
    (this.listeners[type] || []).forEach((fn) => fn(e));
  }
  focus() {
    this.focused = true;
  }
  select() {
    this.selected = true;
  }
  findAll(predicate, found = []) {
    for (const child of this.children) {
      if (predicate(child)) found.push(child);
      child.findAll(predicate, found);
    }
    return found;
  }
}

function createPage() {
  const byId = {};
  for (const id of [
    "todo-form",
    "todo-input",
    "todo-list",
    "empty-message",
    "counter",
    "clear-completed",
  ]) {
    byId[id] = new Element("div");
    byId[id].id = id;
  }

  const filters = ["all", "open", "done"].map((name) => {
    const button = new Element("button");
    button.setAttribute("data-filter", name);
    button.classList.add("filter");
    return button;
  });

  const document = {
    getElementById: (id) => byId[id],
    querySelectorAll: (selector) => (selector === ".filter" ? filters : []),
    createElement: (tag) => new Element(tag),
  };

  const stored = new Map();
  const localStorage = {
    getItem: (key) => (stored.has(key) ? stored.get(key) : null),
    setItem: (key, value) => stored.set(key, String(value)),
  };

  vm.runInNewContext(APP_CODE, { document, localStorage, console });

  return { byId, filters, stored };
}

function labels(page) {
  return page.byId["todo-list"].children.map((item) => {
    const label = item.findAll((el) => el.className === "label")[0];
    return label ? label.textContent : null;
  });
}

function addTask(page, text) {
  page.byId["todo-input"].value = text;
  page.byId["todo-form"].dispatch("submit");
}

function clickFilter(page, name) {
  page.filters.find((b) => b.getAttribute("data-filter") === name).dispatch("click");
}

function clickItemButton(page, index, className) {
  const button = page.byId["todo-list"].children[index].findAll(
    (el) => el.className === className
  )[0];
  button.dispatch("click");
}

function setDone(page, index, done) {
  const checkbox = page.byId["todo-list"].children[index].findAll(
    (el) => el.type === "checkbox"
  )[0];
  checkbox.checked = done;
  checkbox.dispatch("change");
}

function editingItem(page) {
  return page.byId["todo-list"].children.find(
    (item) => item.findAll((el) => el.className === "edit-input").length > 0
  );
}

test("add: trims text, ignores blank tasks, and saves to localStorage", () => {
  const page = createPage();
  addTask(page, "  First task  ");
  addTask(page, "   ");
  addTask(page, "Second task");

  assert.deepEqual(labels(page), ["First task", "Second task"]);
  assert.equal(page.byId["counter"].textContent, "2 tasks left");
  assert.equal(page.byId["empty-message"].classList.contains("hidden"), true);
  assert.equal(
    JSON.parse(page.stored.get("simple-todo-list"))[0].text,
    "First task"
  );
});

test("edit: Enter and Save keep the new text, Escape, Cancel and blank keep the old text", () => {
  const page = createPage();
  addTask(page, "Old text");

  clickItemButton(page, 0, "edit");
  let input = editingItem(page).findAll((el) => el.className === "edit-input")[0];
  assert.equal(input.value, "Old text");
  assert.equal(input.focused, true);
  input.value = "New text";
  input.dispatch("keydown", { key: "Enter" });
  assert.deepEqual(labels(page), ["New text"]);
  assert.equal(
    JSON.parse(page.stored.get("simple-todo-list"))[0].text,
    "New text"
  );

  clickItemButton(page, 0, "edit");
  input = editingItem(page).findAll((el) => el.className === "edit-input")[0];
  input.value = "Saved text";
  clickItemButton(page, 0, "save");
  assert.deepEqual(labels(page), ["Saved text"]);

  clickItemButton(page, 0, "edit");
  input = editingItem(page).findAll((el) => el.className === "edit-input")[0];
  input.value = "Cancel with Escape";
  input.dispatch("keydown", { key: "Escape" });
  assert.deepEqual(labels(page), ["Saved text"]);

  clickItemButton(page, 0, "edit");
  input = editingItem(page).findAll((el) => el.className === "edit-input")[0];
  input.value = "Cancel with button";
  clickItemButton(page, 0, "cancel");
  assert.deepEqual(labels(page), ["Saved text"]);

  clickItemButton(page, 0, "edit");
  input = editingItem(page).findAll((el) => el.className === "edit-input")[0];
  input.value = "   ";
  input.dispatch("keydown", { key: "Enter" });
  assert.deepEqual(labels(page), ["Saved text"]);
});

test("filter: All, Open and Done show the right tasks and mark the active button", () => {
  const page = createPage();
  addTask(page, "Open task");
  addTask(page, "Done task");
  setDone(page, 1, true);

  clickFilter(page, "open");
  assert.deepEqual(labels(page), ["Open task"]);
  assert.equal(
    page.filters.find((b) => b.getAttribute("data-filter") === "open").classList.contains("active"),
    true
  );
  assert.equal(
    page.filters.find((b) => b.getAttribute("data-filter") === "open").getAttribute("aria-pressed"),
    "true"
  );

  clickFilter(page, "done");
  assert.deepEqual(labels(page), ["Done task"]);

  clickFilter(page, "all");
  assert.deepEqual(labels(page), ["Open task", "Done task"]);

  setDone(page, 0, true);
  clickFilter(page, "open");
  assert.deepEqual(labels(page), []);
  assert.equal(page.byId["empty-message"].textContent, "No tasks match this filter.");
  assert.equal(page.byId["empty-message"].classList.contains("hidden"), false);
});

test("filter: adding a task on the Done filter switches back to All", () => {
  const page = createPage();
  addTask(page, "Done task");
  setDone(page, 0, true);
  clickFilter(page, "done");

  addTask(page, "New task");

  const allButton = page.filters.find((b) => b.getAttribute("data-filter") === "all");
  assert.equal(allButton.classList.contains("active"), true);
  assert.deepEqual(labels(page), ["Done task", "New task"]);
});

test("clear completed: removes done tasks and disables the button when none are done", () => {
  const page = createPage();
  const clearButton = page.byId["clear-completed"];
  addTask(page, "Keep me");
  addTask(page, "Remove me");
  assert.equal(clearButton.disabled, true);

  setDone(page, 1, true);
  assert.equal(clearButton.disabled, false);

  clearButton.dispatch("click");
  assert.deepEqual(labels(page), ["Keep me"]);
  assert.equal(page.byId["counter"].textContent, "1 task left");
  assert.equal(clearButton.disabled, true);
  assert.equal(page.byId["empty-message"].classList.contains("hidden"), true);

  addTask(page, "Last task");
  setDone(page, 0, true);
  setDone(page, 1, true);
  clearButton.dispatch("click");
  assert.deepEqual(labels(page), []);
  assert.equal(clearButton.disabled, true);
  assert.equal(page.byId["empty-message"].textContent, "No tasks yet. Add one above.");
});
