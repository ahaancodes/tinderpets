const $ = (s, el = document) => el.querySelector(s);
const view = $('#view');
const state = { tab: 'discover', users: [], meta: { breeds: [], shelters: [] }, me: null, passed: new Set(), shelterId: null, adminSub: 'pets' };

const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const cls = s => String(s || '').split(' ')[0];
const money = n => '₹' + Number(n).toLocaleString('en-IN');
const age = m => m < 12 ? `${m} mo` : `${Math.floor(m / 12)} yr${m % 12 ? ' ' + (m % 12) + ' mo' : ''}`;
const dt = s => (s || '').slice(0, 10);
const hue = s => { let h = 0; for (const c of String(s)) h = (h * 31 + c.charCodeAt(0)) % 360; return h; };
const avatar = p => `<div class="avatar" style="background:hsl(${hue(p.breed_name + p.name)} 45% 38%)" aria-hidden="true">${esc(p.name[0])}</div>`;

async function api(url, method = 'GET', body) {
  const r = await fetch(url, { method, headers: { 'Content-Type': 'application/json' }, body: body ? JSON.stringify(body) : undefined });
  const data = await r.json().catch(() => ({}));
  if (!r.ok) { toast(data.error || 'Something went wrong', true); throw new Error(data.error); }
  return data;
}
let tt;
function toast(msg, err) {
  const t = $('#toast'); t.textContent = msg; t.className = 'show' + (err ? ' err' : '');
  clearTimeout(tt); tt = setTimeout(() => t.className = '', 3200);
}
function dialog(html) { $('#dlgBody').innerHTML = html; const d = $('#dlg'); if (!d.open) d.showModal(); return d; }
function closeDialog() { $('#dlg').close(); }
function formData(form) {
  const o = {};
  for (const el of form.elements) {
    if (!el.name) continue;
    o[el.name] = el.type === 'checkbox' ? el.checked : el.value;
  }
  return o;
}

// ---------- boot ----------
async function boot() {
  [state.users, state.meta] = await Promise.all([api('/api/users'), api('/api/meta')]);
  state.me = Number(localStorage.getItem('me')) || state.users[0]?.user_id;
  state.shelterId = state.meta.shelters[0]?.shelter_id;
  renderWho();
  render();
}
function renderWho() {
  const sel = $('#who');
  sel.innerHTML = state.users.map(u => `<option value="${u.user_id}">${esc(u.full_name)} (${esc(u.city)})</option>`).join('');
  if (!state.users.find(u => u.user_id === state.me)) state.me = state.users[0]?.user_id;
  sel.value = state.me;
}
$('#who').onchange = e => { state.me = Number(e.target.value); localStorage.setItem('me', state.me); state.passed.clear(); render(); };
$('#nav').onclick = e => {
  const b = e.target.closest('button'); if (!b) return;
  state.tab = b.dataset.tab;
  [...$('#nav').children].forEach(x => x.classList.toggle('on', x === b));
  render();
};
const tabs = { discover, browse, journey, desk, admin, reports, sql };
function render() { view.onclick = null; view.innerHTML = '<p class="empty">Loading…</p>'; tabs[state.tab]().catch(() => view.innerHTML = '<p class="empty">Could not load this page.</p>'); }

// ---------- like + interest ----------
async function likePet(pet) {
  const r = await api('/api/likes', 'POST', { user_id: state.me, pet_id: pet.pet_id });
  const d = dialog(`<h3>You liked ${esc(pet.name)}!</h3>
    <p>Send a short message to ${esc(pet.shelter_name)} so they know you're interested.</p>
    <form class="form" id="f"><textarea name="interest_message" placeholder="Hi! I'd love to meet ${esc(pet.name)}…"></textarea>
    <div class="row"><button class="btn">Send interest</button><button type="button" class="btn alt" id="skip">Maybe later</button></div></form>`);
  $('#skip', d).onclick = () => { closeDialog(); render(); };
  $('#f', d).onsubmit = async e => {
    e.preventDefault();
    await api('/api/matches', 'POST', { like_id: r.like_id, interest_message: formData(e.target).interest_message });
    closeDialog(); toast('Interest sent to the shelter'); render();
  };
}
async function unlike(likeId) { await api('/api/likes/' + likeId, 'DELETE'); toast('Removed from your likes'); render(); }

// ---------- Discover ----------
async function discover() {
  const all = await api(`/api/pets?status=Available&user_id=${state.me}&sort=new`);
  const deck = all.filter(p => !p.my_like_id && !state.passed.has(p.pet_id));
  if (!deck.length) { view.innerHTML = `<h2>Discover</h2><p class="empty">You've seen every available pet for now. Check <b>My journey</b> for replies, or reopen <b>Browse</b>.</p>
    <p style="text-align:center"><button class="btn alt" id="again">Show passed pets again</button></p>`;
    $('#again').onclick = () => { state.passed.clear(); render(); }; return; }
  const p = deck[0];
  view.innerHTML = `<h2>Discover</h2><p class="meta">Pass or like. ${deck.length} pets waiting.</p>
  <div class="swipe"><article class="card">${avatar(p)}
    <div class="row"><h3 style="margin:0">${esc(p.name)}</h3><span class="sp"></span><span class="pill">${esc(p.category)}</span></div>
    <div class="meta">${esc(p.breed_name)} · ${esc(p.gender)} · ${age(p.age_months)} · ${esc(p.size)}</div>
    <p style="margin:6px 0">${esc(p.description)}</p>
    <div class="meta">Temperament: ${esc(p.temperament)}</div>
    <div class="meta">${esc(p.shelter_name)}, ${esc(p.shelter_city)} · Fee ${money(p.adoption_fee)} · ${p.vaccinated ? 'Vaccinated' : 'Not yet vaccinated'}</div>
    <div class="meta">${p.like_count} ${p.like_count === 1 ? 'person likes' : 'people like'} ${esc(p.name)}</div>
    <div class="acts"><button class="circle" id="pass" aria-label="Pass">✕</button><button class="circle yes" id="like" aria-label="Like">♥</button></div>
  </article></div>`;
  $('#pass').onclick = () => { state.passed.add(p.pet_id); render(); };
  $('#like').onclick = () => likePet(p);
}

// ---------- Browse ----------
async function browse() {
  const cities = [...new Set(state.meta.shelters.map(s => s.city))];
  view.innerHTML = `<h2>Browse pets</h2>
  <form class="filters" id="flt">
    <input name="q" placeholder="Search name, breed, story…" aria-label="Search">
    <select name="category"><option value="">All animals</option><option>Dog</option><option>Cat</option><option>Rabbit</option><option>Bird</option></select>
    <select name="size"><option value="">Any size</option><option>Small</option><option>Medium</option><option>Large</option></select>
    <select name="city"><option value="">Any city</option>${cities.map(c => `<option>${esc(c)}</option>`).join('')}</select>
    <select name="status"><option value="Available">Available</option><option value="">Any status</option><option>Pending</option><option>Adopted</option></select>
    <input name="max_fee" type="number" min="0" placeholder="Max fee ₹" style="width:120px">
    <select name="sort"><option value="new">Newest</option><option value="fee">Lowest fee</option><option value="age">Youngest</option></select>
  </form><div id="res"></div>`;
  const run = async () => {
    const qs = new URLSearchParams(Object.entries(formData($('#flt'))).filter(([, v]) => v !== ''));
    qs.set('user_id', state.me);
    const pets = await api('/api/pets?' + qs);
    $('#res').innerHTML = pets.length ? `<div class="grid">${pets.map(p => `<article class="card">${avatar(p)}
      <div class="row"><h3 style="margin:0">${esc(p.name)}</h3><span class="sp"></span><span class="pill ${cls(p.status)}">${esc(p.status)}</span></div>
      <div class="meta">${esc(p.breed_name)} · ${esc(p.gender)} · ${age(p.age_months)}</div>
      <div class="meta">${esc(p.shelter_name)}, ${esc(p.shelter_city)} · ${money(p.adoption_fee)} · ♥ ${p.like_count}</div>
      <div class="row" style="margin-top:6px"><button class="btn alt small" data-d="${p.pet_id}">Details</button>
      ${p.my_like_id ? `<button class="btn small bad" data-u="${p.my_like_id}">Unlike</button>`
        : p.status === 'Adopted' ? '' : `<button class="btn small" data-l="${p.pet_id}">♥ Like</button>`}</div></article>`).join('')}</div>`
      : '<p class="empty">No pets match those filters.</p>';
    $('#res').onclick = async e => {
      const b = e.target.closest('button'); if (!b) return;
      if (b.dataset.d) return petDetails(b.dataset.d);
      if (b.dataset.u) return unlike(b.dataset.u);
      if (b.dataset.l) return likePet(pets.find(p => p.pet_id == b.dataset.l));
    };
  };
  $('#flt').oninput = run; $('#flt').onsubmit = e => { e.preventDefault(); run(); };
  run();
}
async function petDetails(id) {
  const p = await api('/api/pets/' + id);
  dialog(`<h3>${esc(p.name)} <span class="pill ${cls(p.status)}">${esc(p.status)}</span></h3>
  <p class="meta">${esc(p.category)} · ${esc(p.breed_name)} · ${esc(p.gender)} · ${age(p.age_months)} · ${esc(p.color)}</p>
  <p>${esc(p.description)}</p>
  <p class="meta">Energy: ${esc(p.energy_level)} · Typical lifespan ${p.avg_lifespan_years} yrs · Fee ${money(p.adoption_fee)}<br>
  ${esc(p.shelter_name)}, ${esc(p.shelter_city)} · ${esc(p.shelter_phone)} · ${esc(p.shelter_email)}</p>
  <h3>Medical history</h3>
  ${p.medical.length ? `<div class="scroll"><table><tr><th>Date</th><th>Type</th><th>Details</th><th>Vet</th></tr>${p.medical.map(m => `<tr><td>${dt(m.record_date)}</td><td>${esc(m.record_type)}</td><td>${esc(m.description)}</td><td>${esc(m.vet_name)}</td></tr>`).join('')}</table></div>` : '<p class="meta">No records yet.</p>'}
  <div class="row" style="margin-top:14px"><button class="btn alt" onclick="closeDialog()">Close</button></div>`);
}

// ---------- My journey ----------
async function journey() {
  const rows = await api(`/api/users/${state.me}/journey`);
  const user = state.users.find(u => u.user_id === state.me);
  view.innerHTML = `<h2>${esc(user.full_name)}'s journey</h2><p class="meta">Like → interest → match → application → approval → adoption.</p>` +
    (rows.length ? rows.map(r => {
      const st = [['Liked', true], ['Interest sent', !!r.match_id], ['Matched', r.match_status === 'Matched'], ['Applied', !!r.application_id],
        ['Approved', ['Approved'].includes(r.application_status) || !!r.adoption_id], ['Adopted', !!r.adoption_id]];
      let actions = '';
      if (!r.match_id) actions += `<button class="btn small" data-i="${r.like_id}">Express interest</button><button class="btn small bad" data-u="${r.like_id}">Unlike</button>`;
      if (r.match_status === 'Matched' && !r.application_id) actions += `<button class="btn small" data-a="${r.match_id}" data-n="${esc(r.pet_name)}">Apply to adopt</button>`;
      if (['Submitted', 'Under Review'].includes(r.application_status)) actions += `<button class="btn small bad" data-w="${r.application_id}">Withdraw</button>`;
      if (r.adoption_id && !r.review_id) actions += `<button class="btn small" data-r="${r.adoption_id}">Leave a review</button>`;
      return `<article class="card journey"><div class="row"><h3 style="margin:0">${esc(r.pet_name)}</h3><span class="meta">${esc(r.breed_name)} · ${esc(r.shelter_name)}</span><span class="sp"></span>
        ${r.match_status ? `<span class="pill ${r.match_status}">Match: ${esc(r.match_status)}</span>` : ''}
        ${r.application_status ? `<span class="pill ${cls(r.application_status)}">Application: ${esc(r.application_status)}</span>` : ''}</div>
        <div class="steps">${st.map(([n, d]) => `<span class="step ${d ? 'done' : ''}">${d ? '✓ ' : ''}${n}</span>`).join('')}</div>
        ${r.interest_message ? `<div class="meta">You: “${esc(r.interest_message)}”</div>` : ''}
        ${r.shelter_reply ? `<div class="meta">Shelter: “${esc(r.shelter_reply)}”</div>` : ''}
        ${r.reviewer_notes ? `<div class="meta">Review notes: ${esc(r.reviewer_notes)}</div>` : ''}
        ${r.rating ? `<div class="meta">Your rating: ${'★'.repeat(r.rating)}</div>` : ''}
        <div class="row">${actions}</div></article>`;
    }).join('') : '<p class="empty">No likes yet. Head to Discover to start swiping.</p>');
  view.onclick = async e => {
    const b = e.target.closest('button'); if (!b) return;
    if (b.dataset.u) return unlike(b.dataset.u);
    if (b.dataset.w) { await api(`/api/applications/${b.dataset.w}/withdraw`, 'PUT'); toast('Application withdrawn'); return render(); }
    if (b.dataset.i) return textDialog('Express interest', 'Write to the shelter', async msg => { await api('/api/matches', 'POST', { like_id: b.dataset.i, interest_message: msg }); toast('Interest sent'); });
    if (b.dataset.a) return textDialog(`Apply to adopt ${b.dataset.n}`, 'Why would you be a great home?', async msg => { await api('/api/applications', 'POST', { match_id: b.dataset.a, reason: msg }); toast('Application submitted'); });
    if (b.dataset.r) return reviewDialog(b.dataset.r);
  };
}
function textDialog(title, label, onSend) {
  const d = dialog(`<h3>${esc(title)}</h3><form class="form" id="f"><label>${esc(label)}<textarea name="m" required></textarea></label>
    <div class="row"><button class="btn">Send</button><button type="button" class="btn alt" onclick="closeDialog()">Cancel</button></div></form>`);
  $('#f', d).onsubmit = async e => { e.preventDefault(); await onSend(formData(e.target).m); closeDialog(); render(); };
}
function reviewDialog(adoptionId) {
  const d = dialog(`<h3>Review your adoption</h3><form class="form" id="f">
    <label>Rating<select name="rating"><option value="5">5 – Wonderful</option><option value="4">4</option><option value="3">3</option><option value="2">2</option><option value="1">1</option></select></label>
    <label>Comment<textarea name="comment"></textarea></label>
    <div class="row"><button class="btn">Submit</button><button type="button" class="btn alt" onclick="closeDialog()">Cancel</button></div></form>`);
  $('#f', d).onsubmit = async e => { e.preventDefault(); const o = formData(e.target); await api('/api/reviews', 'POST', { adoption_id: adoptionId, ...o, rating: Number(o.rating) }); closeDialog(); toast('Thanks for the review'); render(); };
}

// ---------- Shelter desk ----------
async function desk() {
  const rows = await api('/api/desk/' + state.shelterId);
  view.innerHTML = `<h2>Shelter desk</h2><p class="meta">Respond to interest, review applications and complete adoptions.</p>
  <div class="filters"><label>Shelter / owner <select id="shel">${state.meta.shelters.map(s => `<option value="${s.shelter_id}" ${s.shelter_id == state.shelterId ? 'selected' : ''}>${esc(s.name)} (${esc(s.city)})</option>`).join('')}</select></label></div>
  ${rows.length ? `<div class="scroll"><table><tr><th>Pet</th><th>Interested user</th><th>Message</th><th>Match</th><th>Application</th><th>Actions</th></tr>
  ${rows.map(r => `<tr><td><b>${esc(r.pet_name)}</b><br><span class="pill ${cls(r.pet_status)}">${esc(r.pet_status)}</span></td>
    <td>${esc(r.user_name)}<br><span class="meta">${esc(r.user_city)} · ${esc(r.housing_type)}${r.has_garden ? ' + garden' : ''}</span></td>
    <td>${esc(r.interest_message)}</td>
    <td><span class="pill ${r.match_status}">${esc(r.match_status)}</span></td>
    <td>${r.application_status ? `<span class="pill ${cls(r.application_status)}">${esc(r.application_status)}</span><br><span class="meta">${esc(r.reason)}</span>` : '—'}</td>
    <td><div class="row">
      ${r.match_status === 'Pending' ? `<button class="btn small" data-m="Matched" data-id="${r.match_id}">Accept</button><button class="btn small bad" data-m="Declined" data-id="${r.match_id}">Decline</button>` : ''}
      ${['Submitted', 'Under Review'].includes(r.application_status) ? `<button class="btn small" data-v="Approved" data-id="${r.application_id}">Approve</button><button class="btn small bad" data-v="Rejected" data-id="${r.application_id}">Reject</button>` : ''}
      ${r.application_status === 'Approved' && r.pet_status !== 'Adopted' ? `<button class="btn small" data-c="${r.application_id}">Complete adoption</button>` : ''}
    </div></td></tr>`).join('')}</table></div>` : '<p class="empty">No interest in this shelter\'s pets yet.</p>'}`;
  $('#shel').onchange = e => { state.shelterId = e.target.value; render(); };
  view.onclick = async e => {
    const b = e.target.closest('button'); if (!b) return;
    if (b.dataset.m) return textDialog(b.dataset.m === 'Matched' ? 'Accept interest' : 'Decline interest', 'Reply to the user', async msg => { await api(`/api/matches/${b.dataset.id}/respond`, 'PUT', { status: b.dataset.m, shelter_reply: msg }); toast('Reply sent'); });
    if (b.dataset.v) return textDialog(b.dataset.v + ' application', 'Reviewer notes', async msg => { await api(`/api/applications/${b.dataset.id}/review`, 'PUT', { status: b.dataset.v, reviewer_notes: msg }); toast('Application ' + b.dataset.v.toLowerCase()); });
    if (b.dataset.c) { if (!confirm('Complete this adoption? The pet will be marked Adopted and other open applications will be rejected.')) return; await api('/api/adoptions', 'POST', { application_id: b.dataset.c }); toast('Adoption completed 🎉'); render(); }
  };
}

// ---------- Manage (CRUD) ----------
async function admin() {
  view.innerHTML = `<h2>Manage records</h2><div class="row" style="margin-bottom:14px">
    <button class="btn ${state.adminSub === 'pets' ? '' : 'alt'}" data-s="pets">Pets</button>
    <button class="btn ${state.adminSub === 'users' ? '' : 'alt'}" data-s="users">Users</button></div><div id="sub"></div>`;
  view.onclick = e => { const b = e.target.closest('button[data-s]'); if (b) { state.adminSub = b.dataset.s; admin(); } };
  return state.adminSub === 'pets' ? adminPets() : adminUsers();
}
const opt = (list, val, text) => list.map(x => `<option value="${x[val]}">${esc(typeof text === 'function' ? text(x) : x[text])}</option>`).join('');

async function adminPets() {
  const pets = await api('/api/pets?user_id=0');
  $('#sub').innerHTML = `<div class="row" style="margin-bottom:10px"><button class="btn" id="add">+ Add pet</button></div>
  <div class="scroll"><table><tr><th>Name</th><th>Breed</th><th>Shelter</th><th>Age</th><th>Fee</th><th>Status</th><th></th></tr>
  ${pets.map(p => `<tr><td>${esc(p.name)}</td><td>${esc(p.breed_name)}</td><td>${esc(p.shelter_name)}</td><td>${age(p.age_months)}</td><td>${money(p.adoption_fee)}</td>
  <td><span class="pill ${cls(p.status)}">${esc(p.status)}</span></td>
  <td><div class="row"><button class="btn alt small" data-e="${p.pet_id}">Edit</button><button class="btn alt small" data-med="${p.pet_id}">+ Medical</button><button class="btn bad small" data-x="${p.pet_id}">Delete</button></div></td></tr>`).join('')}</table></div>`;
  $('#add').onclick = () => petForm();
  $('#sub').onclick = async e => {
    const b = e.target.closest('button'); if (!b) return;
    if (b.dataset.e) return petForm(pets.find(p => p.pet_id == b.dataset.e));
    if (b.dataset.med) return medForm(b.dataset.med);
    if (b.dataset.x && confirm('Delete this pet and its likes and medical records?')) { await api('/api/pets/' + b.dataset.x, 'DELETE'); toast('Pet deleted'); admin(); }
  };
}
function petForm(p = {}) {
  const d = dialog(`<h3>${p.pet_id ? 'Edit' : 'Add'} pet</h3><form class="form" id="f">
    <label>Name<input name="name" required value="${esc(p.name)}"></label>
    <label>Breed<select name="breed_id">${opt(state.meta.breeds, 'breed_id', b => `${b.category} – ${b.breed_name}`)}</select></label>
    <label>Shelter / owner<select name="shelter_id">${opt(state.meta.shelters, 'shelter_id', 'name')}</select></label>
    <div class="row"><label>Gender<select name="gender"><option>Male</option><option>Female</option></select></label>
    <label>Age (months)<input name="age_months" type="number" min="0" required value="${p.age_months ?? ''}" style="width:110px"></label>
    <label>Fee ₹<input name="adoption_fee" type="number" min="0" value="${p.adoption_fee ?? 0}" style="width:110px"></label></div>
    <label>Colour<input name="color" value="${esc(p.color)}"></label>
    <label>Description<textarea name="description">${esc(p.description)}</textarea></label>
    <label>Status<select name="status"><option>Available</option><option>Pending</option><option>Adopted</option><option>Under Care</option></select></label>
    <div class="row"><label class="inline"><input type="checkbox" name="vaccinated" ${p.vaccinated ? 'checked' : ''}> Vaccinated</label>
    <label class="inline"><input type="checkbox" name="neutered" ${p.neutered ? 'checked' : ''}> Neutered</label></div>
    <div class="row"><button class="btn">Save</button><button type="button" class="btn alt" onclick="closeDialog()">Cancel</button></div></form>`);
  const f = $('#f', d);
  if (p.pet_id) { f.breed_id.value = p.breed_id; f.shelter_id.value = p.shelter_id; f.gender.value = p.gender; f.status.value = p.status; }
  f.onsubmit = async e => {
    e.preventDefault();
    await api(p.pet_id ? '/api/pets/' + p.pet_id : '/api/pets', p.pet_id ? 'PUT' : 'POST', formData(f));
    closeDialog(); toast('Pet saved'); admin();
  };
}
function medForm(petId) {
  const d = dialog(`<h3>Add medical record</h3><form class="form" id="f">
    <label>Date<input type="date" name="record_date" required></label>
    <label>Type<select name="record_type"><option>Vaccination</option><option>Checkup</option><option>Surgery</option><option>Treatment</option><option>Deworming</option></select></label>
    <label>Description<input name="description" required></label><label>Vet<input name="vet_name"></label><label>Cost ₹<input type="number" name="cost" min="0" value="0"></label>
    <div class="row"><button class="btn">Save</button><button type="button" class="btn alt" onclick="closeDialog()">Cancel</button></div></form>`);
  $('#f', d).onsubmit = async e => { e.preventDefault(); await api(`/api/pets/${petId}/medical`, 'POST', formData(e.target)); closeDialog(); toast('Record added'); };
}
async function adminUsers() {
  await refreshUsers();
  $('#sub').innerHTML = `<div class="row" style="margin-bottom:10px"><button class="btn" id="add">+ Add user</button></div>
  <div class="scroll"><table><tr><th>Name</th><th>Email</th><th>City</th><th>Home</th><th>Prefers</th><th></th></tr>
  ${state.users.map(u => `<tr><td>${esc(u.full_name)}</td><td>${esc(u.email)}</td><td>${esc(u.city)}</td><td>${esc(u.housing_type)}${u.has_garden ? ' + garden' : ''}</td>
  <td>${esc(u.preferred_size || '')} ${esc(u.preferred_category || '')}</td>
  <td><div class="row"><button class="btn alt small" data-e="${u.user_id}">Edit</button><button class="btn bad small" data-x="${u.user_id}">Delete</button></div></td></tr>`).join('')}</table></div>`;
  $('#add').onclick = () => userForm();
  $('#sub').onclick = async e => {
    const b = e.target.closest('button'); if (!b) return;
    if (b.dataset.e) return userForm(state.users.find(u => u.user_id == b.dataset.e));
    if (b.dataset.x && confirm('Delete this user and their likes, matches and applications?')) { await api('/api/users/' + b.dataset.x, 'DELETE'); toast('User deleted'); await refreshUsers(); admin(); }
  };
}
async function refreshUsers() { state.users = await api('/api/users'); renderWho(); }
function userForm(u = {}) {
  const d = dialog(`<h3>${u.user_id ? 'Edit' : 'Add'} user</h3><form class="form" id="f">
    <label>Full name<input name="full_name" required value="${esc(u.full_name)}"></label>
    <label>Email<input type="email" name="email" required value="${esc(u.email)}"></label>
    <label>Phone<input name="phone" value="${esc(u.phone)}"></label><label>City<input name="city" required value="${esc(u.city)}"></label>
    <label>Housing<select name="housing_type"><option>Apartment</option><option>House</option><option>Farm</option></select></label>
    <label class="inline"><input type="checkbox" name="has_garden" ${u.has_garden ? 'checked' : ''}> Has a garden</label>
    <label>Preferred animal<select name="preferred_category"><option value="">No preference</option><option>Dog</option><option>Cat</option><option>Rabbit</option><option>Bird</option></select></label>
    <label>Preferred size<select name="preferred_size"><option value="">No preference</option><option>Small</option><option>Medium</option><option>Large</option></select></label>
    <div class="row"><button class="btn">Save</button><button type="button" class="btn alt" onclick="closeDialog()">Cancel</button></div></form>`);
  const f = $('#f', d);
  f.housing_type.value = u.housing_type || 'Apartment'; f.preferred_category.value = u.preferred_category || ''; f.preferred_size.value = u.preferred_size || '';
  f.onsubmit = async e => {
    e.preventDefault();
    await api(u.user_id ? '/api/users/' + u.user_id : '/api/users', u.user_id ? 'PUT' : 'POST', formData(f));
    closeDialog(); toast('User saved'); await refreshUsers(); admin();
  };
}

// ---------- Reports ----------
async function reports() {
  const r = await api('/api/reports'); const t = r.totals;
  const max = Math.max(...r.byCategory.map(c => Number(c.pets)), 1);
  view.innerHTML = `<h2>Reports</h2><div class="stats">
    ${[['Pets', t.pets], ['Available now', t.available], ['Users', t.users], ['Likes', t.likes], ['Matches', t.matches], ['Applications', t.applications], ['Adoptions', t.adoptions], ['Fees collected', money(t.fees_collected)]]
      .map(([k, v]) => `<div class="stat"><b>${v}</b>${k}</div>`).join('')}</div>
  <div class="two">
    <div><h3>Pets by animal type</h3><table>${r.byCategory.map(c => `<tr><td>${esc(c.category)}</td><td style="width:50%"><div class="bar" style="width:${c.pets / max * 100}%"></div></td><td>${c.pets} (${c.adopted} adopted)</td></tr>`).join('')}</table></div>
    <div><h3>Most liked pets</h3><table>${r.topLiked.map(c => `<tr><td>${esc(c.name)}</td><td>${esc(c.breed_name)}</td><td>♥ ${c.likes}</td></tr>`).join('')}</table></div>
    <div><h3>Shelters</h3><table><tr><th>Shelter</th><th>Pets</th><th>Adopted</th></tr>${r.shelters.map(c => `<tr><td>${esc(c.name)}</td><td>${c.pets}</td><td>${c.adopted}</td></tr>`).join('')}</table></div>
    <div><h3>Pet status</h3><table>${r.statusBreakdown.map(c => `<tr><td><span class="pill ${cls(c.status)}">${esc(c.status)}</span></td><td>${c.total}</td></tr>`).join('')}</table></div>
  </div>`;
}

// ---------- SQL lab ----------
async function sql() {
  const qs = await api('/api/sqllab');
  view.innerHTML = `<h2>SQL lab</h2><p class="meta">The ${qs.length} demonstration queries from the project, run live against MySQL. UPDATE and DELETE examples run in a transaction that is rolled back.</p>` +
    qs.map(q => `<article class="card" style="margin-bottom:12px"><h3>${esc(q.title)}</h3><pre class="sql">${esc(q.sql)}</pre>
    <div><button class="btn small" data-q="${q.id}">Run query</button></div><div class="scroll" id="out${q.id}"></div></article>`).join('');
  view.onclick = async e => {
    const b = e.target.closest('button[data-q]'); if (!b) return;
    const { rows } = await api('/api/sqllab/' + b.dataset.q, 'POST');
    const out = $('#out' + b.dataset.q);
    if (!rows.length) { out.innerHTML = '<p class="meta">Query returned no rows.</p>'; return; }
    const cols = Object.keys(rows[0]);
    out.innerHTML = `<table style="margin-top:10px"><tr>${cols.map(c => `<th>${esc(c)}</th>`).join('')}</tr>${rows.map(r => `<tr>${cols.map(c => `<td>${esc(r[c])}</td>`).join('')}</tr>`).join('')}</table><p class="meta">${rows.length} row(s)</p>`;
  };
}

boot();
