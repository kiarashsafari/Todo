"use client";

import React, {
  useState,
  useReducer,
  useEffect,
  useCallback,
  useMemo,
  useRef,
  memo,
} from "react";

export type FilterStatus = "all" | "active" | "completed";

export interface Todo {
  id: string;
  text: string;
  completed: boolean;
  createdAt: number;
}

type Action =
  | { type: "ADD"; payload: string }
  | { type: "TOGGLE"; payload: string }
  | { type: "DELETE"; payload: string }
  | { type: "EDIT"; payload: { id: string; text: string } }
  | { type: "CLEAR_COMPLETED" }
  | { type: "TOGGLE_ALL"; payload: boolean };

const STORAGE_KEY = "todos_v1";

function todoReducer(state: Todo[], action: Action): Todo[] {
  switch (action.type) {
    case "ADD": {
      const text = action.payload.trim();
      if (!text) return state;
      const newTodo: Todo = {
        id: crypto.randomUUID
          ? crypto.randomUUID()
          : `${Date.now()}-${Math.random()}`,
        text,
        completed: false,
        createdAt: Date.now(),
      };
      return [newTodo, ...state];
    }
    case "TOGGLE":
      return state.map((todo) =>
        todo.id === action.payload
          ? { ...todo, completed: !todo.completed }
          : todo,
      );
    case "DELETE":
      return state.filter((todo) => todo.id !== action.payload);
    case "EDIT": {
      const trimmed = action.payload.text.trim();
      if (!trimmed) {
        return state.filter((todo) => todo.id !== action.payload.id);
      }
      return state.map((todo) =>
        todo.id === action.payload.id ? { ...todo, text: trimmed } : todo,
      );
    }
    case "CLEAR_COMPLETED":
      return state.filter((todo) => !todo.completed);
    case "TOGGLE_ALL":
      return state.map((todo) => ({ ...todo, completed: action.payload }));
    default:
      return state;
  }
}

function initTodos(): Todo[] {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    return raw ? (JSON.parse(raw) as Todo[]) : [];
  } catch (err) {
    console.error("Failed reading localStorage:", err);
    return [];
  }
}

interface TodoItemProps {
  todo: Todo;
  onToggle: (id: string) => void;
  onDelete: (id: string) => void;
  onEdit: (id: string, text: string) => void;
}

const TodoItem = memo(function TodoItem({
  todo,
  onToggle,
  onDelete,
  onEdit,
}: TodoItemProps) {
  const [isEditing, setIsEditing] = useState(false);
  const [draftText, setDraftText] = useState(todo.text);
  const editInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (isEditing) {
      editInputRef.current?.focus();
    }
  }, [isEditing]);

  const handleCommit = () => {
    onEdit(todo.id, draftText);
    setIsEditing(false);
  };

  const handleKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === "Enter") {
      handleCommit();
    } else if (e.key === "Escape") {
      setDraftText(todo.text);
      setIsEditing(false);
    }
  };

  return (
    <li
      className={`group flex items-center justify-between p-3 border-b border-gray-100 last:border-0 hover:bg-gray-50/50 transition-colors ${
        todo.completed ? "bg-gray-50/30" : ""
      }`}
    >
      <div className="flex items-center gap-3 flex-1 min-w-0">
        <input
          type="checkbox"
          checked={todo.completed}
          onChange={() => onToggle(todo.id)}
          aria-label={`Mark "${todo.text}" as ${todo.completed ? "active" : "completed"}`}
          className="w-4 h-4 rounded border-gray-300 text-blue-600 focus:ring-blue-500 cursor-pointer"
        />

        {isEditing ? (
          <input
            ref={editInputRef}
            type="text"
            value={draftText}
            onChange={(e) => setDraftText(e.target.value)}
            onBlur={handleCommit}
            onKeyDown={handleKeyDown}
            aria-label="Edit todo text"
            className="w-full px-2 py-1 border border-blue-400 rounded outline-none text-sm text-gray-800"
          />
        ) : (
          <span
            onDoubleClick={() => setIsEditing(true)}
            className={`text-sm text-gray-800 truncate select-none cursor-pointer flex-1 ${
              todo.completed ? "line-through text-gray-400" : ""
            }`}
            title="Double click to edit"
          >
            {todo.text}
          </span>
        )}
      </div>

      <div className="flex items-center gap-2 opacity-0 group-hover:opacity-100 transition-opacity ml-2">
        {!isEditing && (
          <button
            type="button"
            onClick={() => setIsEditing(true)}
            className="text-xs text-gray-500 hover:text-blue-600 px-1 py-0.5"
            aria-label={`Edit ${todo.text}`}
          >
            Edit
          </button>
        )}
        <button
          type="button"
          onClick={() => onDelete(todo.id)}
          className="text-xs text-red-500 hover:text-red-700 px-1 py-0.5"
          aria-label={`Delete ${todo.text}`}
        >
          Delete
        </button>
      </div>
    </li>
  );
});

export default function TodoApp() {
  const [todos, dispatch] = useReducer(todoReducer, undefined, initTodos);
  const [inputValue, setInputValue] = useState("");
  const [filter, setFilter] = useState<FilterStatus>("all");

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(todos));
    } catch (err) {
      console.error("Failed saving to localStorage:", err);
    }
  }, [todos]);

  const counts = useMemo(() => {
    const activeCount = todos.reduce(
      (acc, t) => (!t.completed ? acc + 1 : acc),
      0,
    );
    const completedCount = todos.length - activeCount;
    return { activeCount, completedCount, total: todos.length };
  }, [todos]);

  const filteredTodos = useMemo(() => {
    switch (filter) {
      case "active":
        return todos.filter((t) => !t.completed);
      case "completed":
        return todos.filter((t) => t.completed);
      case "all":
      default:
        return todos;
    }
  }, [todos, filter]);

  const handleToggle = useCallback((id: string) => {
    dispatch({ type: "TOGGLE", payload: id });
  }, []);

  const handleDelete = useCallback((id: string) => {
    dispatch({ type: "DELETE", payload: id });
  }, []);

  const handleEdit = useCallback((id: string, text: string) => {
    dispatch({ type: "EDIT", payload: { id, text } });
  }, []);

  const handleAddTodo = (e: React.FormEvent) => {
    e.preventDefault();
    if (!inputValue.trim()) return;
    dispatch({ type: "ADD", payload: inputValue });
    setInputValue("");
  };

  const isAllCompleted = counts.total > 0 && counts.activeCount === 0;

  //Html & Tailwindcss

  return (
    <main className="max-w-lg mx-auto mt-12 px-4 font-sans antialiased text-gray-900">
      <header className="mb-6 text-center">
        <h1 className="text-3xl font-extrabold tracking-tight text-white">
          Tasks
        </h1>
        <p className="text-xs text-gray-400 mt-1">
          Double-click any item to edit · Enter to save · Esc to cancel
        </p>
      </header>

      <section className="bg-white rounded-xl shadow-sm border border-gray-200 overflow-hidden">
        <form
          onSubmit={handleAddTodo}
          className="flex border-b border-gray-200"
        >
          {counts.total > 0 && (
            <button
              type="button"
              onClick={() =>
                dispatch({ type: "TOGGLE_ALL", payload: !isAllCompleted })
              }
              aria-label="Toggle all tasks"
              className={`px-4 text-sm font-bold border-r border-gray-100 transition-colors ${
                isAllCompleted
                  ? "text-blue-600"
                  : "text-gray-300 hover:text-gray-500"
              }`}
            >
              ✓
            </button>
          )}
          <input
            type="text"
            value={inputValue}
            onChange={(e) => setInputValue(e.target.value)}
            placeholder="What needs to be done?"
            className="w-full px-4 py-3 text-sm focus:outline-none placeholder:text-gray-400"
          />
          <button
            type="submit"
            disabled={!inputValue.trim()}
            className="px-5 bg-blue-600 text-white text-sm font-medium hover:bg-blue-700 disabled:opacity-40 disabled:cursor-not-allowed transition-colors"
          >
            Add
          </button>
        </form>

        {filteredTodos.length === 0 ? (
          <div className="py-12 text-center text-sm text-gray-400">
            {counts.total === 0
              ? "No todos yet. Add one above!"
              : `No ${filter} tasks found.`}
          </div>
        ) : (
          <ul className="divide-y divide-gray-100" role="list">
            {filteredTodos.map((todo) => (
              <TodoItem
                key={todo.id}
                todo={todo}
                onToggle={handleToggle}
                onDelete={handleDelete}
                onEdit={handleEdit}
              />
            ))}
          </ul>
        )}

        {counts.total > 0 && (
          <footer className="px-4 py-2.5 bg-gray-50 border-t border-gray-100 flex flex-wrap items-center justify-between text-xs text-gray-500 gap-2">
            <span>
              <strong>{counts.activeCount}</strong>{" "}
              {counts.activeCount === 1 ? "item" : "items"} left
            </span>

            <div className="flex gap-1" role="group" aria-label="Filter tasks">
              {(["all", "active", "completed"] as const).map((mode) => (
                <button
                  key={mode}
                  type="button"
                  onClick={() => setFilter(mode)}
                  className={`capitalize px-2 py-1 rounded transition-colors ${
                    filter === mode
                      ? "bg-white font-semibold text-gray-900 shadow-sm border border-gray-200"
                      : "hover:text-gray-800"
                  }`}
                >
                  {mode}
                </button>
              ))}
            </div>

            {counts.completedCount > 0 ? (
              <button
                type="button"
                onClick={() => dispatch({ type: "CLEAR_COMPLETED" })}
                className="hover:text-red-600 transition-colors"
              >
                Clear completed
              </button>
            ) : (
              <span className="w-16" /> /* Layout spacer */
            )}
          </footer>
        )}
      </section>
    </main>
  );
}
