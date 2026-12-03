import React, { useEffect, useRef, useState } from 'react';
import { createRoot } from 'react-dom/client';
import '@fontsource/manrope/400.css';
import '@fontsource/manrope/500.css';
import '@fontsource/manrope/600.css';
import './styles.css';

type Status = 'pending' | 'in_progress' | 'done';
type Task = { id: number; title: string; description: string; status: Status; created_at: string; attachment_url: string | null };
const statuses: Record<Status, string> = { pending: 'Pendiente', in_progress: 'En progreso', done: 'Completada' };

async function api<T>(url: string, options?: RequestInit): Promise<T> {
  const response = await fetch(url, options);
  if (!response.ok) {
    const detail = await response.json().catch(() => null);
    throw new Error(detail ? JSON.stringify(detail) : `La petición falló (${response.status}).`);
  }
  return response.status === 204 ? undefined as T : response.json();
}

function App() {
  const [tasks, setTasks] = useState<Task[]>([]);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [editing, setEditing] = useState<Task | null>(null);
  const [filter, setFilter] = useState('all');
  const [removing, setRemoving] = useState<number | null>(null);
  const formRef = useRef<HTMLFormElement>(null);
  const titleRef = useRef<HTMLInputElement>(null);

  async function load() {
    setLoading(true); setError('');
    try { setTasks(await api<Task[]>('/api/tasks/')); }
    catch (e) { setError(`No se pudieron cargar las tareas. Comprueba el backend y vuelve a intentar. ${String(e)}`); }
    finally { setLoading(false); }
  }
  useEffect(() => { void load(); }, []);

  function edit(task: Task | null) {
    setEditing(task); setError(''); setNotice('');
    formRef.current?.reset();
    titleRef.current?.focus();
  }

  async function save(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = event.currentTarget;
    const data = new FormData(form);
    const file = data.get('attachment') as File;
    if (!file.size) data.delete('attachment');
    if (file.size > 10 * 1024 * 1024) { setError('El archivo supera el límite de 10 MB.'); return; }
    data.set('title', String(data.get('title')).trim());
    if (!data.get('title')) { setError('Escribe un título para la tarea.'); return; }
    setBusy(true); setError(''); setNotice('');
    try {
      const saved = await api<Task>(editing ? `/api/tasks/${editing.id}/` : '/api/tasks/', { method: editing ? 'PATCH' : 'POST', body: data });
      setTasks(current => editing ? current.map(t => t.id === saved.id ? saved : t) : [saved, ...current]);
      setEditing(null); form.reset(); setNotice('Tarea guardada.');
    } catch (e) { setError(`No se pudo guardar la tarea. ${String(e)}`); }
    finally { setBusy(false); }
  }

  async function remove(id: number) {
    setBusy(true); setError(''); setNotice('');
    try {
      await api(`/api/tasks/${id}/`, { method: 'DELETE' });
      setTasks(current => current.filter(t => t.id !== id));
      if (editing?.id === id) { setEditing(null); formRef.current?.reset(); }
      setRemoving(null); setNotice('Tarea eliminada.');
    } catch (e) { setError(`No se pudo eliminar la tarea. ${String(e)}`); }
    finally { setBusy(false); }
  }

  const visible = tasks.filter(t => filter === 'all' || t.status === filter);
  return <>
    <a className="skip" href="#main">Ir al contenido</a>
    <header><a className="brand title-1" href="/">✓ TaskFlow</a><span className="caption-2">Tu espacio de trabajo</span></header>
    <main id="main">
      <div className="intro"><p className="caption-1 eyebrow">UN PASO A LA VEZ</p><h1 className="heading-3">Menos pendientes.<br />Más cosas hechas.</h1><p className="body-3">Organiza tus tareas y guarda lo que necesitas para avanzar.</p></div>
      <div className="workspace">
        <section aria-labelledby="list-title">
          <div className="section-head"><h2 id="list-title" className="heading-5">Mis tareas <span className="caption-2">({tasks.length})</span></h2><label className="caption-2">Mostrar <select value={filter} onChange={e => setFilter(e.target.value)}><option value="all">Todas</option>{Object.entries(statuses).map(([key, value]) => <option key={key} value={key}>{value}</option>)}</select></label></div>
          {loading ? <div className="skeleton" role="status">Cargando tareas…</div> : visible.length ? <div className="task-list">{visible.map(task => <article className="task" key={task.id}>
            <div className="task-top"><span className={`badge caption-1 ${task.status}`}>{statuses[task.status]}</span><time className="caption-2" dateTime={task.created_at}>{new Date(task.created_at).toLocaleDateString('es-CO')}</time></div>
            <h3 className="title-2">{task.title}</h3><p className="body-3 description">{task.description || 'Sin descripción.'}</p>
            {task.attachment_url && <a className="attachment caption-1" href={task.attachment_url}>Descargar adjunto ↗</a>}
            <div className="actions">{removing === task.id ? <><span className="caption-2">¿Eliminar esta tarea?</span><button disabled={busy} className="danger" onClick={() => void remove(task.id)}>Eliminar</button><button disabled={busy} className="secondary" onClick={() => setRemoving(null)}>Cancelar</button></> : <><button disabled={busy} className="secondary" onClick={() => edit(task)}>Editar</button><button disabled={busy} className="quiet" onClick={() => setRemoving(task.id)}>Eliminar</button></>}</div>
          </article>)}</div> : <div className="empty"><h3 className="title-2">Un espacio para tu próxima idea</h3><p className="body-3">Crea una tarea o cambia el filtro para ver más.</p></div>}
          {!loading && <button className="quiet" disabled={busy} onClick={() => void load()}>Actualizar lista</button>}
        </section>
        <aside><form ref={formRef} key={editing?.id ?? 'new'} onSubmit={save}>
          <p className="caption-1 eyebrow">DA EL SIGUIENTE PASO</p><h2 className="heading-5">{editing ? 'Editar tarea' : 'Nueva tarea'}</h2>
          <fieldset disabled={busy}>
            <label className="title-4">Título<input ref={titleRef} name="title" required maxLength={200} defaultValue={editing?.title} placeholder="¿Qué quieres hacer?" /></label>
            <label className="title-4">Descripción<textarea name="description" rows={4} defaultValue={editing?.description} placeholder="Añade los detalles que te ayuden…" /></label>
            <label className="title-4">Estado<select name="status" defaultValue={editing?.status ?? 'pending'}>{Object.entries(statuses).map(([key, value]) => <option key={key} value={key}>{value}</option>)}</select></label>
            <label className="title-4">Archivo adjunto<input type="file" name="attachment" /><span className="caption-2">Máximo 10 MB. {editing?.attachment_url ? 'Selecciona un archivo para reemplazar el actual.' : 'Opcional.'}</span></label>
            <button className="primary" type="submit">{busy ? 'Guardando cambios…' : editing ? 'Guardar cambios' : 'Crear tarea'}</button>
            {editing && <button type="button" className="secondary" onClick={() => edit(null)}>Cancelar edición</button>}
          </fieldset>
        </form></aside>
      </div>
      {error && <p className="error body-3" role="alert">{error}</p>}
      <p className="notice body-3" role="status">{notice}</p>
    </main><footer className="caption-2">TaskFlow · Un proyecto para aprender, una tarea a la vez.</footer>
  </>;
}

createRoot(document.getElementById('root')!).render(<React.StrictMode><App /></React.StrictMode>);
