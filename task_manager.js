let taskInput = document.getElementById('task-input');
let taskCompletePlan = document.getElementById('plan-completing-time');
let addBtn = document.getElementById('save-task-btn');
let clearBtn = document.getElementById('clear-task-btn');

taskInput.addEventListener('keydown', function(e){
    if (e.key === 'Enter') {
        addBtn.click();
    }
    else if (e.key === 'Escape') {
        clearBtn.click();
    }
});

taskCompletePlan.addEventListener('keydown', function(e) {
    if (e.key === 'Enter') {
        addBtn.click();
    }
    else if (e.key === 'Escape') {
        clearBtn.click();
    }
});

addBtn.onclick = function () {
    let taskText = taskInput.value.trim();

    if (taskText == '') return;
    
    addBtn.textContent = 'Saved';
    addBtn.style.backgroundColor = 'green';

    setTimeout(function() {
        addBtn.style.backgroundColor = 'black';
        addBtn.textContent = 'Save';
    }, 1500);

    addTask();
}

clearBtn.addEventListener('click', function() {
    if (taskInput.value.trim() == '' && taskCompletePlan.value == '') return;
    if (taskCompletePlan.value !== '') taskCompletePlan.value = null;
    if ( taskInput.value !== '') taskInput.value = '';
    
    clearBtn.style.backgroundColor = '#7c0a02';
    clearBtn.textContent = 'Cleared';

    setTimeout(function() {
        clearBtn.style.backgroundColor = 'black';
        clearBtn.textContent = 'Clear';
    }, 1500);
});

let deleteButton = document.createElement('button');// globally defined
deleteButton.textContent = 'Delete';
deleteButton.className = 'delete-btn';

let completeButton = document.createElement('button'); // globally defined
completeButton.textContent = 'Complete';
completeButton.className = 'complete-btn';

let recentTasks = document.getElementById('recent-tasks');
let showMoreRecentBtn = document.getElementById('see-more-recents-btn');

let incompleteTasks = document.getElementById('incomplete-tasks');
let showMoreIncompleteBtn = document.getElementById('see-more-incomplete-btn');

let completedTasks = document.getElementById('completed-tasks');
let showMoreCompletedBtn = document.getElementById('see-more-completed-btn');

function makeTable(box) {
    let table = document.createElement('table');
    table.className = 'task-table';

    let thead = document.createElement('thead');
    let headRow = document.createElement('tr');
    ['Task', 'Added at', 'Planned days', 'Countdown', 'Status', 'Action buttons'].forEach(function (text) {
        let th = document.createElement('th');
        th.textContent = text;
        headRow.append(th);
    });
    thead.append(headRow);

    let tbody = document.createElement('tbody');
    table.append(thead, tbody);
    box.insertBefore(table, box.firstElementChild);

    return tbody;   // tasks go into the tbody
}

let recentTaskLists = makeTable(recentTasks);
let incompleteTaskLists = makeTable(incompleteTasks);
let completedTaskLists = makeTable(completedTasks);

let maxVisible = window.innerWidth < 600 ? 3 : 5;

window.addEventListener('resize', function () {
    maxVisible = window.innerWidth < 600 ? 3 : 5;
    // re-run each holder's update so the rows and button refresh
    Object.values(holders).forEach(function (h) { h.update(); });
});

function setupHolder(box, list, btn) {
    box.classList.add('task-box');

    if (!btn) {                                  // create the button if the HTML has none
        btn = document.createElement('button');
        btn.className = 'see-more-btn';
        box.after(btn);
    }
    btn.textContent = 'See more';

    function applyState() {
        let expanded = box.classList.contains('show-more');
        btn.className = expanded ? 'see-less-btn' : 'see-more-btn';
        btn.textContent = expanded ? 'See less' : 'See more';
    }

    btn.addEventListener('click', function () {
        box.classList.toggle('show-more');
        applyState();
    });

    function update() {
        Array.from(list.children).forEach(function (row, i) {
            row.classList.toggle('extra-row', i >= maxVisible);
        });

        if (list.children.length <= maxVisible) {
            btn.style.display = 'none';
            box.classList.remove('show-more');
        } else {
            btn.style.display = '';
        }
        applyState();
    }

    new MutationObserver(update).observe(list, { childList: true });
    update();

    return { box, list, btn, update };
}

let holders = {
    recent:     setupHolder(recentTasks, recentTaskLists, showMoreRecentBtn),  
    incomplete: setupHolder(incompleteTasks, incompleteTaskLists, showMoreIncompleteBtn),
    completed:  setupHolder(completedTasks, completedTaskLists, showMoreCompletedBtn)
};

function placeTask(taskObj, newTask) {
    let target;
    if (taskObj.completed) {
        target = holders.completed;
    } else if (taskObj.dueAt && taskObj.dueAt - Date.now() <= 0) {
        target = holders.incomplete;
    } else {
        target = holders.recent;
    }
    target.list.prepend(newTask); 
}

let tasksArray = [];
let nextId = 1;

function saveTasks() {
    localStorage.setItem('tasks', JSON.stringify(tasksArray));
}

function loadTasks() {
    try {
        let saved = localStorage.getItem('tasks');
        return saved ? JSON.parse(saved) : [];
    } catch (err) {
        return [];   // saved text was broken, start fresh
    }
}

function renderTask(taskObj) {
    let newTask = document.createElement('tr');
    newTask.className = 'task-item';

    let label = document.createElement('span');
    label.classList.add('task-title');
    label.textContent = taskObj.text;

    let createdAt = document.createElement('span');
    createdAt.className = 'created-at';
    createdAt.textContent = `Added at ${taskObj.date} ${taskObj.time}`;

    let planSpan = document.createElement('span');
    planSpan.className = 'plan';
    planSpan.textContent = (taskObj.plan == null) ? 'Not planned' : `Planned days: ${taskObj.plan}`;

    let countdown = document.createElement('span');
    countdown.className = 'countdown';

    let completeDate = document.createElement('span');   // created first
    completeDate.classList.add('update-date');

    let cloneCompleteButton = completeButton.cloneNode(true);

    function formatSpan(ms) {
        let t = Math.floor(Math.abs(ms) / 1000);
        let n, word;
        if (t < 60)         { n = t;                           word = 'sec'; }
        else if (t < 3600)  { n = Math.floor(t / 60);          word = 'min'; }
        else if (t < 86400) { n = Math.floor(t / 3600);        word = 'hr';  }
        else                { n = Math.floor(t / 86400);       word = 'day'; }
        return `${n} ${word}${n === 1 ? '' : 's'}`;
    }

    let intervalId = null;   // countdown timer
    let agoId = null;        // "completed ago" timer
    let expiredTime = null;  // after time is up

    function updateCountdown() {
        if (taskObj.completed) { clearInterval(intervalId); return; }
        if (!taskObj.dueAt) {
            countdown.textContent = 'Undetermined';
            clearInterval(intervalId);
            return;
        }

        let leftMs = taskObj.dueAt - Date.now();
        if (leftMs <= 0) {
            clearInterval(intervalId);
            showIncomplete();
            placeTask(taskObj, newTask);
            return;
        }
        
        let left = Math.ceil(leftMs / 1000);
        let d = Math.floor(left / 86400);
        let h = Math.floor((left % 86400) / 3600);
        let m = Math.floor((left % 3600) / 60);
        let s = left % 60;
        
        if (left <= 3600) {
            countdown.classList.add('warning');
        }

        countdown.textContent = `${d}d ${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')} left`;
    }

    function sinceTimeUp() {
        countdown.textContent = `${formatSpan(Date.now() - taskObj.dueAt)} overdue`;
    }

    function showIncomplete() {
        if (taskObj.completed) {
            clearInterval(intervalId);
            clearInterval(expiredTime);
            return;
        }
        if (!taskObj.dueAt) {
            clearInterval(intervalId);
            countdown.textContent = 'Undetermined';
            clearInterval(expiredTime);
            return;
        }

        let overdueMs = Date.now() - taskObj.dueAt;
        if (overdueMs <= 0) {
            completeDate.textContent = 'Waiting';
            clearInterval(expiredTime);
            return;
        }

        countdown.classList.remove('warning');
        clearInterval(intervalId);
        clearInterval(expiredTime);   // never keep two overdue timers
        completeDate.textContent = 'Not completed in time';
        sinceTimeUp();
        expiredTime = setInterval(sinceTimeUp, 1000);
    }

    function updateCompletedAgo() {
        completeDate.textContent = `Completed ${formatSpan(Date.now() - taskObj.completedAt)} ago`;
    }

    function showCompleted() {
        cloneCompleteButton.textContent = 'Completed';

        if (taskObj.delayTime === null || taskObj.delayTime === undefined) {
            countdown.textContent = 'Undetermined';
        } else if (taskObj.delayTime >= 0) {
            countdown.textContent = `${formatSpan(taskObj.delayTime)} before due`;
        } else {
            countdown.textContent = `${formatSpan(taskObj.delayTime)} after due`;
        }

        countdown.classList.remove('warning');
        clearInterval(intervalId);
        clearInterval(expiredTime); 
        clearInterval(agoId);
        updateCompletedAgo();
        agoId = setInterval(updateCompletedAgo, 1000);
    }

    if (taskObj.completed) {
        showCompleted();
    } else if (taskObj.dueAt && taskObj.dueAt - Date.now() <= 0) {
        showIncomplete();
    } else {
        completeDate.textContent = 'Waiting';
        intervalId = setInterval(updateCountdown, 1000);
        updateCountdown();
    }

    cloneCompleteButton.addEventListener('click', function () {
        if (taskObj.completed) return;

        let nowMs = Date.now();
        taskObj.completed = true;
        taskObj.completedAt = nowMs;
        taskObj.delayTime = taskObj.dueAt ? taskObj.dueAt - nowMs : null;

        showCompleted();
        placeTask(taskObj, newTask);
        saveTasks();
    });

    let cloneDeleteButton = deleteButton.cloneNode(true);
    cloneDeleteButton.addEventListener('click', function () {
        if (confirm("It'll be permanently deleted!")) {
            tasksArray = tasksArray.filter(function (t) {
                return t.id !== taskObj.id;
            });
            clearInterval(intervalId);
            clearInterval(agoId);
            clearInterval(expiredTime);
            newTask.remove();
            saveTasks();
        }
    });

    function cell(...nodes) {
        let td = document.createElement('td');
        td.append(...nodes);
        return td;
    }

    newTask.append(
        cell(label),
        cell(createdAt),
        cell(planSpan),
        cell(countdown),
        cell(completeDate),
        cell(cloneCompleteButton, cloneDeleteButton)
    );
    placeTask(taskObj, newTask);
}

function addTask() {
    let taskText = taskInput.value.trim();
    if (taskText === '') return;

    let days = parseFloat(taskCompletePlan.value);
    let plan = isNaN(days) ? null : days;

    if (plan !== null && plan < 0.5) {
        alert('Plan must be at least 0.5 days.');
        return;
    }

    let now = new Date();
    let dueAt = plan === null ? null : now.getTime() + plan * 86400000; 

    let taskObj = {
        id: nextId++,
        text: taskText,
        date: now.toLocaleDateString(),
        time: now.toLocaleTimeString(),
        plan: plan,
        dueAt:dueAt, 
    };

    tasksArray.unshift(taskObj);
    saveTasks();
    renderTask(taskObj);

    taskInput.value = '';
    taskCompletePlan.value = '';
}

tasksArray = loadTasks();
nextId = tasksArray.reduce(function (max, t) {
    return Math.max(max, t.id);
}, 0) + 1;

for (let i = tasksArray.length - 1; i >= 0; i--) {
    renderTask(tasksArray[i]);
}