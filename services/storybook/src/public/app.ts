import type { Component, PublicApplication, Revision, Collection } from '../models.js';
interface ElementMap {
  'state-select': HTMLSelectElement; 'record-states': HTMLSelectElement;
  'record-title': HTMLInputElement; 'author-dialog': HTMLDialogElement;
  'author-form': HTMLFormElement; preview: HTMLIFrameElement;
  'new-story': HTMLButtonElement; 'new-lab': HTMLButtonElement;
  'previous-step': HTMLButtonElement; 'next-step': HTMLButtonElement;
}
function $<K extends keyof ElementMap>(id: K): ElementMap[K];
function $(id: string): HTMLElement;
function $(id: string): HTMLElement {
  const element = document.getElementById(id);
  if (!element) throw new Error(`Missing UI element: ${id}`);
  return element;
}
const errorMessage = (error: unknown) => error instanceof Error ? error.message : String(error);
let applications: PublicApplication[] = []; let selected: Component | undefined; let selectedApplication: PublicApplication | undefined; const records: Record<Collection, Revision[]> = { stories: [], labs: [] };
let authorType: Collection = 'stories'; let revisionId: string | undefined; let activeRecord: Revision | undefined; let stepIndex = 0;
async function api<T>(url: string, options?: RequestInit): Promise<T> {
  const response = await fetch(url, options); const value = await response.json();
  if (!response.ok) throw new Error(value.error || 'Request failed');
  return value as T;
}
function text<K extends keyof HTMLElementTagNameMap>(tag: K, value: string, className?: string): HTMLElementTagNameMap[K] { const element = document.createElement(tag); element.textContent = value; if (className) element.className = className; return element; }
function message(error?: string) { $('message').hidden = !error; $('message').textContent = error || ''; }
function view(name: string) {
  for (const kind of ['catalog', 'stories', 'labs']) { $(`${kind}-view`).hidden = kind !== name; const button = document.querySelector(`[data-view="${kind}"]`)!; if (kind === name) button.setAttribute('aria-current', 'page'); else button.removeAttribute('aria-current'); }
}
function showComponent(application: PublicApplication, component: Component) {
  selectedApplication = application; selected = component;
  $('inspector').hidden = false;
  $('new-story').disabled = false; $('new-lab').disabled = false;
  $('breadcrumb').textContent = `${application.name} / ${component.level}s`;
  $('component-name').textContent = component.name;
  $('state-select').replaceChildren(...component.states.map(state => new Option(state.name, state.id)));
  $('artifact-details').textContent = `${component.kind.toUpperCase()} · ${component.id} · Build ${component.version.slice(0, 12)}`;
  $('internal-templates').textContent = `Internal templates: ${(component.internalTemplates || []).join(', ') || 'None'}`;
  $('contracts').replaceChildren(...(component.contractUrls || []).map(url => { const li = document.createElement('li'); const link = text('a', url.split('/').pop() || url); link.href = url; link.target = '_blank'; li.append(link); return li; }));
}
function defaultPreview() {
  activeRecord = undefined; stepIndex = 0; sessionStorage.removeItem('activeLab');
  $('lab-banner').hidden = true; $('story-controls').hidden = true; $('state-select').disabled = false;
  $('preview-label').textContent = 'Current default';
  if (selected) { $('inspector').hidden = false; $('state-select').value = selected.states[0].id; $('preview').src = selected.states[0].previewUrl!; $('preview').hidden = false; }
  history.replaceState(null, '', location.pathname); message();
  if (!selected) { $('preview').hidden = true; $('inspector').hidden = true; message('No current default is available.'); }
}
function select(application: PublicApplication, component: Component) { showComponent(application, component); defaultPreview(); }
function listApplications() {
  $('app-count').textContent = String(applications.length);
  $('applications').replaceChildren(...applications.map(application => {
    const card = text('article', '', 'catalog-card'); card.append(text('span', 'Application', 'badge'), text('h2', application.name), text('p', application.description || ''));
    for (const component of application.components) { const button = text('button', `Explore ${component.name}`); button.addEventListener('click', () => select(application, component)); card.append(button); }
    card.append(text('p', `${application.components.length} published component(s)`)); return card;
  }));
}
async function refreshRecords() {
  for (const type of ['stories', 'labs'] as const) {
    records[type] = await api<Revision[]>(`/api/${type}`); $(type === 'stories' ? 'story-count' : 'lab-count').textContent = String(records[type].length);
    $(type).replaceChildren(...records[type].map(record => {
      const card = text('article', '', 'catalog-card'); card.append(text('span', `Revision ${record.revision}`, 'badge'), text('h2', record.title), text('p', `${record.componentId} · ${record.steps.length} state(s)`));
      const link = text('a', type === 'labs' ? 'Activate Lab' : 'Open story'); link.href = `?${type === 'labs' ? 'lab' : 'story'}=${record.id}&revision=${record.revision}`;
      const revise = text('button', 'Create new revision'); revise.addEventListener('click', () => { const app = applications.find(item => item.id === record.applicationId); const component = app?.components.find(item => item.id === record.componentId); if (!app || !component) { message('The source component is unavailable.'); return; } showComponent(app, component); openAuthor(type, record); });
      card.append(link);
      if (type === 'labs') { const config = text('a', 'Composer experiment JSON'); config.href = `/api/labs/${record.id}/revisions/${record.revision}/experiment.json`; config.download = `lab-${record.id}-r${record.revision}.json`; card.append(document.createElement('br'), config); }
      card.append(document.createElement('br'), revise); return card;
    }));
    if (!records[type].length) $(type).append(text('p', type === 'labs' ? 'No Labs yet. Explore a component to create one.' : 'No stories yet. Explore a component to create one.', 'muted'));
  }
}
function setStep() {
  if (!activeRecord) return;
  const step = activeRecord.steps[stepIndex]; $('preview').src = step.previewUrl; $('preview').hidden = false;
  $('state-select').value = step.stateId;
  $('preview-label').textContent = `${activeRecord.title} · Revision ${activeRecord.revision} · ${stepIndex + 1}/${activeRecord.steps.length}: ${step.name}`;
  $('previous-step').disabled = stepIndex === 0; $('next-step').disabled = stepIndex === activeRecord.steps.length - 1;
}
async function activate(type: Collection, id: string, revision: string | number) {
  try {
    const record = await api<Revision>(`/api/${type}/${encodeURIComponent(id)}/revisions/${encodeURIComponent(revision)}`);
    const app = applications.find(item => item.id === record.applicationId); const component = app?.components.find(item => item.id === record.componentId);
    if (app && component) showComponent(app, component);
    else { $('inspector').hidden = false; $('component-name').textContent = record.componentId; $('state-select').replaceChildren(...record.steps.map(step => new Option(step.name, step.stateId))); $('new-story').disabled = true; $('new-lab').disabled = true; }
    activeRecord = record; stepIndex = 0; $('state-select').disabled = true; $('lab-banner').hidden = type !== 'labs';
    $('story-controls').hidden = type !== 'stories';
    if (type === 'labs') { $('lab-label').textContent = `Lab active: ${record.title} · Revision ${record.revision}`; sessionStorage.setItem('activeLab', JSON.stringify({ id, revision })); }
    else sessionStorage.removeItem('activeLab');
    setStep(); message();
  } catch (error) { $('preview').hidden = true; $('inspector').hidden = true; $('lab-banner').hidden = false; $('lab-label').textContent = type === 'labs' ? 'This Lab no longer exists.' : 'This Story no longer exists.'; message(errorMessage(error)); }
}
function openAuthor(type: Collection, record?: Revision) {
  if (!selected) return;
  authorType = type; revisionId = record?.id;
  $('dialog-title').textContent = `${record ? 'New revision' : 'Create'} ${type === 'labs' ? 'Lab' : 'story'}`;
  $('record-title').value = record?.title || '';
  ($('replacement-old') as HTMLInputElement).value = record?.replacement?.old || '';
  ($('replacement-new') as HTMLInputElement).value = record?.replacement?.new || '';
  ($('replacement-namespace') as HTMLInputElement).value = record?.replacement?.namespace || '';
  $('record-states').multiple = type === 'stories'; $('record-states').size = type === 'stories' ? selected.states.length : 1;
  $('states-label').firstChild!.textContent = type === 'stories' ? 'Story steps' : 'State';
  $('replacement-fields').hidden = type !== 'labs';
  $('record-states').replaceChildren(...selected.states.map(state => { const option = new Option(state.name, state.id); option.selected = record ? record.steps.some(step => step.stateId === state.id) : state.id === $('state-select').value; return option; }));
  $('author-help').textContent = type === 'stories' ? 'Select the states to walk through. They play in the listed order.' : 'Save a state preview and optionally configure a versioned component replacement.';
  $('form-error').textContent = ''; $('author-dialog').showModal();
}
for (const button of document.querySelectorAll('[data-view]')) button.addEventListener('click', () => view((button as HTMLButtonElement).dataset.view || 'catalog'));
$('state-select').addEventListener('change', () => { const state = selected!.states.find(item => item.id === $('state-select').value); $('preview').src = state!.previewUrl!; $('preview-label').textContent = state!.name; });
$('leave-lab').addEventListener('click', defaultPreview);
$('new-story').addEventListener('click', () => openAuthor('stories'));
$('new-lab').addEventListener('click', () => openAuthor('labs'));
$('close-dialog').addEventListener('click', () => $('author-dialog').close());
$('previous-step').addEventListener('click', () => { if (stepIndex > 0) { stepIndex--; setStep(); } });
$('next-step').addEventListener('click', () => { if (activeRecord && stepIndex + 1 < activeRecord.steps.length) { stepIndex++; setStep(); } });
$('author-form').addEventListener('submit', async event => {
  event.preventDefault();
  if (!selected || !selectedApplication) return;
  const stateIds = [...$('record-states').selectedOptions].map(option => option.value);
  const oldId = ($('replacement-old') as HTMLInputElement).value.trim();
  const newId = ($('replacement-new') as HTMLInputElement).value.trim();
  const namespace = ($('replacement-namespace') as HTMLInputElement).value.trim();
  const input = { title: $('record-title').value, applicationId: selectedApplication.id, componentId: selected.id, stateId: stateIds[0], stateIds,
    ...(oldId || newId || namespace ? {replacement: {old: oldId, new: newId, ...(namespace ? {namespace} : {})}} : {}) };
  const save = (event as SubmitEvent).submitter as HTMLButtonElement; save.disabled = true;
  try {
    const url = revisionId ? `/api/${authorType}/${revisionId}/revisions` : `/api/${authorType}`;
    const record = await api<Revision>(url, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(input) });
    $('author-dialog').close(); await refreshRecords();
    history.replaceState(null, '', `?${authorType === 'labs' ? 'lab' : 'story'}=${record.id}&revision=${record.revision}`);
    await activate(authorType, record.id, record.revision);
  } catch (error) { $('form-error').textContent = errorMessage(error); } finally { save.disabled = false; }
});
(async () => {
  try { applications = (await api<{ applications: PublicApplication[] }>('/api/catalog')).applications; }
  catch (error) { message(`Application discovery unavailable: ${errorMessage(error)}`); }
  try {
    listApplications(); await refreshRecords();
    if (applications[0]?.components[0]) showComponent(applications[0], applications[0].components[0]);
    const params = new URLSearchParams(location.search);
    const id = params.get('lab') || params.get('story');
    if (id) await activate(params.has('lab') ? 'labs' : 'stories', id, params.get('revision') || '1');
    else {
      const saved = sessionStorage.getItem('activeLab');
      if (saved) { const value = JSON.parse(saved); await activate('labs', value.id, value.revision); }
      else defaultPreview();
    }
  } catch (error) { message(errorMessage(error)); }
})();
