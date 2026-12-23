import { useState, type FormEvent } from "react";
import { Plus, Trash2 } from "lucide-react";
import { usePersistentState } from "../hooks";
import { cn } from "../utils/cn";

export function Notes() {
  const [text, setText] = usePersistentState("start-menu.notes", "");
  const words = text.trim() ? text.trim().split(/\s+/).length : 0;

  return (
    <div className="flex h-full flex-col">
      <textarea
        value={text}
        onChange={(e) => setText(e.target.value)}
        placeholder="Write something…"
        aria-label="Note"
        className="min-h-0 flex-1 resize-none bg-amber-50/60 p-4 text-sm leading-6 text-slate-800 outline-none"
      />
      <div className="border-t border-stone-200 px-4 py-1.5 text-xs text-slate-500">
        {words} {words === 1 ? "word" : "words"}
      </div>
    </div>
  );
}

type Task = { id: number; title: string; done: boolean };

export function Tasks() {
  const [tasks, setTasks] = usePersistentState<Task[]>("start-menu.tasks", []);
  const [draft, setDraft] = useState("");

  const add = (event: FormEvent) => {
    event.preventDefault();
    const title = draft.trim();
    if (!title) return;
    setTasks((list) => [...list, { id: Date.now(), title, done: false }]);
    setDraft("");
  };

  return (
    <div className="p-4">
      <form onSubmit={add} className="flex gap-2">
        <input value={draft} onChange={(e) => setDraft(e.target.value)} placeholder="Add a task" aria-label="New task" className="min-w-0 flex-1 rounded-xl border border-stone-300 px-3 py-2 text-sm outline-none focus:border-(--accent)" />
        <button aria-label="Add task" className="rounded-xl bg-(--accent) px-3 text-white">
          <Plus className="h-4 w-4" />
        </button>
      </form>
      <ul className="mt-3 space-y-1">
        {tasks.map((task) => (
          <li key={task.id} className="flex items-center gap-3 rounded-lg px-2 py-1.5 hover:bg-stone-100">
            <label className="flex min-w-0 flex-1 items-center gap-3">
              <input
                type="checkbox"
                checked={task.done}
                onChange={() => setTasks((list) => list.map((t) => (t.id === task.id ? { ...t, done: !t.done } : t)))}
                className="h-4 w-4 accent-(--accent)"
              />
              <span className={cn("break-words text-sm text-slate-800", task.done && "text-slate-400 line-through")}>{task.title}</span>
            </label>
            <button onClick={() => setTasks((list) => list.filter((t) => t.id !== task.id))} aria-label={`Delete ${task.title}`} className="rounded p-1 text-slate-400 hover:text-rose-600">
              <Trash2 className="h-4 w-4" />
            </button>
          </li>
        ))}
      </ul>
      {!tasks.length && <p className="py-8 text-center text-sm text-slate-500">No tasks yet.</p>}
    </div>
  );
}
