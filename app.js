const get = id => document.getElementById(id);
const key = 'bodyTrack.records.v1';
const doses = {'위고비':['0.25','0.5','1','1.7','2.4'], '마운자로':['2.5','5','7.5','10','12.5','15']};
const checks = ['pressure','panic','hair','injected'];
const headers = ['날짜','체중_kg','혈압약','공황장애약','탈모약','주사','주사약','용량_mg'];
const today = new Date();
const localDate = [today.getFullYear(), String(today.getMonth()+1).padStart(2,'0'), String(today.getDate()).padStart(2,'0')].join('-');
let records = {};
try {
  records = JSON.parse(localStorage.getItem(key) || '{}');
} catch {
  get('message').textContent = '저장된 기록을 읽지 못했습니다. CSV 백업을 확인해 주세요.';
}

function doseLabel(value) {
  return (value === '1' ? '1.0' : value) + ' mg';
}

function setDoses(value = '') {
  get('dose').replaceChildren(new Option('선택', ''), ...doses[get('drug').value].map(d => new Option(doseLabel(d), d)));
  get('dose').value = value;
}

function loadDay() {
  const item = records[get('date').value];
  get('weight').value = item?.weight ?? '';
  for (const check of checks) get(check).checked = Boolean(item?.[check]);
  get('drug').value = item?.drug || '위고비';
  setDoses(item?.dose);
  updateInjection();
  get('message').textContent = item ? '저장된 기록을 불러왔습니다.' : '';
}

function updateInjection() {
  get('injectionFields').hidden = !get('injected').checked;
  get('drug').disabled = get('dose').disabled = !get('injected').checked;
  get('dose').required = get('injected').checked;
}

function commit(next) {
  localStorage.setItem(key, JSON.stringify(next));
  records = next;
}

function render() {
  const sorted = Object.entries(records).sort(([a],[b]) => a.localeCompare(b));
  const weights = sorted.filter(([,item]) => item.weight !== null);
  get('empty').hidden = sorted.length > 0;
  get('history').replaceChildren(...sorted.slice(-14).reverse().map(([date,item]) => {
    const li = document.createElement('li');
    const button = document.createElement('button');
    const summary = [
      item.weight === null ? '' : item.weight + ' kg',
      item.pressure && '혈압약', item.panic && '공황장애약', item.hair && '탈모약',
      item.injected && (item.drug + ' ' + doseLabel(item.dose))
    ].filter(Boolean);
    button.textContent = [date,...summary].join(' · ');
    button.onclick = () => {
      get('date').value = date;
      loadDay();
      get('record').scrollIntoView();
    };
    li.append(button);
    return li;
  }));
  get('chart').hidden = !weights.length;
  get('trend').textContent = weights.length ? '최근 체중 ' + weights.at(-1)[1].weight + ' kg · ' + weights.length + '건' : '체중을 저장하면 그래프가 표시됩니다.';
  if (weights.length) drawWeightChart(get('chart'), weights);
}

get('record').onsubmit = event => {
  event.preventDefault();
  const item = {weight:get('weight').value === '' ? null : get('weight').valueAsNumber};
  for(const check of checks) item[check] = get(check).checked;
  item.drug = item.injected ? get('drug').value : '';
  item.dose = item.injected ? get('dose').value : '';
  try {
    commit({...records,[get('date').value]:item});
    render();
    get('message').textContent = '저장했습니다.';
  } catch {
    get('message').textContent = '저장하지 못했습니다. 브라우저 저장 공간을 확인해 주세요.';
  }
};

get('export').onclick = () => {
  const rows = Object.entries(records).sort(([a],[b]) => a.localeCompare(b)).map(([day,item]) =>
    [day,item.weight ?? '',...checks.map(check => Number(item[check])),item.drug,item.dose].join(','));
  const url = URL.createObjectURL(new Blob(['\uFEFF' + [headers.join(','),...rows].join('\r\n')], {type:'text/csv;charset=utf-8'}));
  const link = document.createElement('a');
  link.href = url;
  link.download = 'bodyTrack-' + localDate + '.csv';
  link.click();
  setTimeout(() => URL.revokeObjectURL(url),3000);
};

function parseBackup(csv) {
  const [header,...lines] = csv.replace(/^\uFEFF/,'').trimEnd().split(/\r?\n/);
  if (header !== headers.join(',') || !lines.length) throw Error('이 앱에서 저장한 기록이 담긴 CSV를 선택해 주세요.');
  const imported = {};
  for(const [index,line] of lines.entries()){
    const parts=line.split(',');
    const [day,w,p,a,h,i,drug,dose]=parts;
    const time=Date.parse(day);
    const validDay=/^\d{4}-\d{2}-\d{2}$/.test(day) && Number.isFinite(time) && new Date(time).toISOString().slice(0,10)===day;
    const validWeight=w==='' || (/^\d+(\.\d)?$/.test(w) && Number.isFinite(Number(w)) && Number(w)>0);
    const validDose=i==='1' ? Object.hasOwn(doses,drug) && doses[drug].includes(dose) : drug==='' && dose==='';
    if(parts.length!==headers.length || !validDay || !validWeight || ![p,a,h,i].every(value=>value==='0'||value==='1') || !validDose || Object.hasOwn(imported,day)){
      throw Error((index+2)+'번째 줄의 기록을 확인해 주세요.');
    }
    imported[day]={weight:w===''?null:Number(w),pressure:p==='1',panic:a==='1',hair:h==='1',injected:i==='1',drug,dose};
  }
  return imported;
}

get('restore').onclick = () => get('file').click();
get('file').onchange = async () => {
  const file=get('file').files[0];
  if(!file) return;
  const status=get('backupStatus');
  try {
    const imported=parseBackup(await file.text());
    const days=Object.keys(imported);
    const overlap=days.filter(day=>Object.hasOwn(records,day)).length;
    if(overlap && !confirm('같은 날짜 '+overlap+'건을 CSV 기록으로 바꿀까요?')) {
      status.textContent='복원을 취소했습니다.';
      return;
    }
    commit({...records,...imported});
    loadDay();
    render();
    status.textContent=days.length+'건을 복원했습니다.';
  } catch(error) {
    status.textContent=error.message || 'CSV를 복원하지 못했습니다.';
  } finally {
    get('file').value='';
  }
};

get('date').value=localDate;
get('date').onchange=loadDay;
get('drug').onchange=()=>setDoses();
get('injected').onchange=updateInjection;
window.addEventListener('resize',render);
loadDay();
render();
