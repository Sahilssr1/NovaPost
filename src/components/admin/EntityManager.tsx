"use client";
import { useCallback, useEffect, useState } from "react";
import { Pencil, Plus, Search, Trash2 } from "lucide-react";
import { api, cn } from "@/lib/client";
import { ENTITY_UI, getPath, setPath, type FieldDef } from "@/lib/admin-fields";
import { useToast } from "@/components/ui/Toast";
import { Modal } from "@/components/ui/Modal";
import { Field, Input, Select, Textarea, Toggle } from "@/components/ui/Field";

type ItemT = Record<string, unknown> & { _count?: { templates: number } };

/** Fields → form state (dates as yyyy-mm-dd, prices in rupees, lists as lines). */
function toForm(fields: FieldDef[], item: Record<string, unknown>) {
  let f: Record<string, unknown> = { ...item };
  for (const fd of fields) {
    const v = getPath(item, fd.key);
    if (fd.type === "date") f = setPath(f, fd.key, v ? new Date(String(v)).toLocaleDateString("en-CA") : "");
    else if (fd.type === "rupees") f = setPath(f, fd.key, v === undefined ? "" : String(Number(v) / 100));
    else if (fd.type === "list") f = setPath(f, fd.key, Array.isArray(v) ? v.join("\n") : "");
    else if (v === null || v === undefined) f = setPath(f, fd.key, fd.type === "bool" ? false : "");
  }
  return f;
}

function fromForm(fields: FieldDef[], form: Record<string, unknown>, defaults: Record<string, unknown>) {
  let out: Record<string, unknown> = {};
  for (const k of Object.keys(defaults)) if (!fields.some((f) => f.key === k || f.key.startsWith(k + "."))) out[k] = form[k] ?? defaults[k];
  for (const fd of fields) {
    const v = getPath(form, fd.key);
    let val: unknown = v;
    if (fd.type === "number") val = v === "" || v === undefined ? 0 : Number(v);
    else if (fd.type === "rupees") val = Math.round(Number(v || 0) * 100);
    else if (fd.type === "list") val = String(v ?? "").split("\n").map((s) => s.trim()).filter(Boolean);
    else if (fd.type === "date") val = v ? String(v) : fd.required ? v : null;
    else if (fd.type === "text" || fd.type === "textarea" || fd.type === "color") val = String(v ?? "").trim();
    out = setPath(out, fd.key, val);
  }
  return out;
}

export function EntityManager({ entity }: { entity: string }) {
  const ui = ENTITY_UI[entity];
  const toast = useToast();
  const [items, setItems] = useState<ItemT[] | null>(null);
  const [q, setQ] = useState("");
  const [editing, setEditing] = useState<{ id: string | null; form: Record<string, unknown> } | null>(null);
  const [deleting, setDeleting] = useState<ItemT | null>(null);
  const [saving, setSaving] = useState(false);
  const [errors, setErrors] = useState<Record<string, string>>({});

  const load = useCallback(async () => {
    try {
      setItems((await api<{ items: ItemT[] }>(`/api/admin/taxonomy/${entity}`)).items);
    } catch (e) {
      toast.error(e);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [entity]);
  useEffect(() => void load(), [load]);

  const idOf = (i: ItemT) => String(i[ui.idField]);
  const shown = (items ?? []).filter((i) => !q || `${ui.titleOf(i)} ${ui.subtitleOf(i)}`.toLowerCase().includes(q.toLowerCase()));

  function openNew() {
    setErrors({});
    setEditing({ id: null, form: toForm(ui.fields, ui.defaults) });
  }
  function openEdit(i: ItemT) {
    setErrors({});
    setEditing({ id: idOf(i), form: toForm(ui.fields, i) });
  }

  async function save(e: React.FormEvent) {
    e.preventDefault();
    if (!editing) return;
    setSaving(true);
    setErrors({});
    try {
      const body = fromForm(ui.fields, editing.form, ui.defaults);
      if (editing.id) await api(`/api/admin/taxonomy/${entity}/${encodeURIComponent(editing.id)}`, { method: "PATCH", json: body });
      else await api(`/api/admin/taxonomy/${entity}`, { method: "POST", json: body });
      toast.success(editing.id ? "Saved" : `New ${ui.singular} added`);
      setEditing(null);
      load();
    } catch (err) {
      const fe = (err as { data?: { issues?: { fieldErrors?: Record<string, string[]> } } }).data?.issues?.fieldErrors;
      if (fe) setErrors(Object.fromEntries(Object.entries(fe).map(([k, v]) => [k, v[0]])));
      toast.error(err);
    } finally {
      setSaving(false);
    }
  }

  async function remove(i: ItemT) {
    try {
      await api(`/api/admin/taxonomy/${entity}/${encodeURIComponent(idOf(i))}`, { method: "DELETE" });
      toast.success(`Deleted ${ui.titleOf(i)}`);
      setDeleting(null);
      load();
    } catch (e) {
      toast.error(e);
      setDeleting(null);
    }
  }

  async function toggleActive(i: ItemT) {
    try {
      await api(`/api/admin/taxonomy/${entity}/${encodeURIComponent(idOf(i))}`, { method: "PATCH", json: { active: !i.active } });
      load();
    } catch (e) {
      toast.error(e);
    }
  }

  const hasActive = ui.fields.some((f) => f.key === "active");

  return (
    <>
      <div className="mb-4 flex flex-wrap items-center gap-3">
        <label className="relative min-w-0 flex-1 sm:max-w-xs">
          <span className="sr-only">Search {ui.title.toLowerCase()}</span>
          <Search className="pointer-events-none absolute left-3.5 top-1/2 size-4 -translate-y-1/2 text-muted" />
          <Input value={q} onChange={(e) => setQ(e.target.value)} placeholder={`Search ${ui.title.toLowerCase()}`} className="pl-10" />
        </label>
        <span className="text-sm text-muted">{items ? `${items.length} total` : "Loading…"}</span>
        <button onClick={openNew} className="ml-auto inline-flex items-center gap-1.5 rounded-xl bg-brand px-4 py-2.5 text-sm font-bold text-white shadow-sm hover:bg-brand-deep">
          <Plus className="size-4" /> Add {ui.singular}
        </button>
      </div>

      <ul className="divide-y divide-line overflow-hidden rounded-2xl border border-line bg-white shadow-card">
        {!items &&
          Array.from({ length: 6 }).map((_, i) => (
            <li key={i} className="p-4">
              <div className="h-4 w-1/2 animate-pulse rounded bg-ink/5" />
            </li>
          ))}
        {items && shown.length === 0 && <li className="p-10 text-center text-muted">Nothing found.</li>}
        {shown.map((i) => (
          <li key={idOf(i)} className={cn("flex items-center gap-3 px-4 py-3", hasActive && !i.active && "bg-paper/70")}>
            {"color" in i && i.color ? <span className="size-3 shrink-0 rounded-full" style={{ background: String(i.color) }} aria-hidden /> : null}
            <div className="min-w-0 flex-1">
              <p className={cn("truncate font-semibold", hasActive && !i.active && "text-muted line-through decoration-1")}>{ui.titleOf(i)}</p>
              <p className="truncate text-xs text-muted">{ui.subtitleOf(i)}</p>
            </div>
            {i._count && <span className="hidden whitespace-nowrap text-xs text-muted sm:inline">{i._count.templates} templates</span>}
            {hasActive && (
              <span className="hidden sm:block">
                <Toggle checked={!!i.active} onChange={() => toggleActive(i)} label={i.active ? "On" : "Off"} />
              </span>
            )}
            <button onClick={() => openEdit(i)} className="rounded-lg p-2 text-muted hover:bg-paper hover:text-ink" aria-label={`Edit ${ui.titleOf(i)}`}>
              <Pencil className="size-4" />
            </button>
            <button onClick={() => setDeleting(i)} className="rounded-lg p-2 text-muted hover:bg-coral-soft hover:text-[#C2392F]" aria-label={`Delete ${ui.titleOf(i)}`}>
              <Trash2 className="size-4" />
            </button>
          </li>
        ))}
      </ul>

      <Modal open={!!editing} onClose={() => setEditing(null)} title={editing?.id ? `Edit ${ui.singular}` : `Add ${ui.singular}`} width="max-w-2xl">
        {editing && (
          <form onSubmit={save} className="space-y-4">
            <div className="grid gap-3 sm:grid-cols-2">
              {ui.fields
                .filter((f) => f.type !== "bool")
                .map((f) => (
                  <div key={f.key} className={f.half ? "" : "sm:col-span-2"}>
                    <FieldInput
                      def={f}
                      value={getPath(editing.form, f.key)}
                      error={errors[f.key.split(".")[0]]}
                      onChange={(v) => setEditing((x) => (x ? { ...x, form: setPath(x.form, f.key, v) } : x))}
                    />
                  </div>
                ))}
            </div>
            {ui.fields.some((f) => f.type === "bool") && (
              <div className="flex flex-wrap gap-x-6 gap-y-3 rounded-2xl bg-paper p-4">
                {ui.fields
                  .filter((f) => f.type === "bool")
                  .map((f) => (
                    <Toggle key={f.key} checked={!!getPath(editing.form, f.key)} onChange={(v) => setEditing((x) => (x ? { ...x, form: setPath(x.form, f.key, v) } : x))} label={f.label} />
                  ))}
              </div>
            )}
            <div className="flex justify-end gap-2 pt-1">
              <button type="button" onClick={() => setEditing(null)} className="rounded-xl px-4 py-2.5 text-sm font-semibold hover:bg-paper">
                Cancel
              </button>
              <button disabled={saving} className="rounded-xl bg-brand px-4 py-2.5 text-sm font-bold text-white hover:bg-brand-deep disabled:opacity-50">
                {saving ? "Saving…" : "Save"}
              </button>
            </div>
          </form>
        )}
      </Modal>

      <Modal open={!!deleting} onClose={() => setDeleting(null)} title={`Delete this ${ui.singular}?`}>
        <p className="text-sm text-muted">
          “{deleting && ui.titleOf(deleting)}” will be removed permanently.
          {hasActive && " If templates still use it, deleting is blocked — switch it off instead to hide it."}
        </p>
        <div className="mt-5 flex justify-end gap-2">
          <button onClick={() => setDeleting(null)} className="rounded-xl px-4 py-2.5 text-sm font-semibold hover:bg-paper">
            Cancel
          </button>
          <button onClick={() => deleting && remove(deleting)} className="rounded-xl bg-[#D92D20] px-4 py-2.5 text-sm font-bold text-white hover:bg-[#B42318]">
            Delete
          </button>
        </div>
      </Modal>
    </>
  );
}

function FieldInput({ def, value, onChange, error }: { def: FieldDef; value: unknown; onChange: (v: unknown) => void; error?: string }) {
  const id = `f-${def.key.replace(/\./g, "-")}`;
  const v = value === null || value === undefined ? "" : String(value);
  let input: React.ReactNode;
  switch (def.type) {
    case "textarea":
      input = <Textarea id={id} rows={3} value={v} onChange={(e) => onChange(e.target.value)} />;
      break;
    case "list":
      input = <Textarea id={id} rows={5} value={v} onChange={(e) => onChange(e.target.value)} />;
      break;
    case "select":
      input = (
        <Select id={id} value={v} required={def.required} onChange={(e) => onChange(e.target.value)}>
          {def.options?.map((o) => (
            <option key={o.value} value={o.value}>
              {o.label}
            </option>
          ))}
        </Select>
      );
      break;
    case "color":
      input = (
        <div className="flex items-center gap-2">
          <input type="color" aria-label={`${def.label} picker`} value={/^#[0-9a-f]{6}$/i.test(v) ? v : "#7955e9"} onChange={(e) => onChange(e.target.value)} className="h-11 w-12 cursor-pointer rounded-xl border border-line bg-white p-1" />
          <Input id={id} value={v} onChange={(e) => onChange(e.target.value)} placeholder="#7955e9" className="font-mono" />
        </div>
      );
      break;
    case "date":
      input = <Input id={id} type="date" required={def.required} value={v} onChange={(e) => onChange(e.target.value)} />;
      break;
    case "number":
      input = <Input id={id} type="number" value={v} onChange={(e) => onChange(e.target.value)} />;
      break;
    case "rupees":
      input = <Input id={id} type="number" min={0} step="1" required={def.required} value={v} onChange={(e) => onChange(e.target.value)} />;
      break;
    default:
      input = <Input id={id} required={def.required} value={v} onChange={(e) => onChange(e.target.value)} />;
  }
  return (
    <Field label={def.label} hint={def.hint} error={error} htmlFor={id}>
      {input}
    </Field>
  );
}
