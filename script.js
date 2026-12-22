let type_content = document.querySelector('.type_content p');
let input = document.getElementById('typeValue');
let resetBtn = document.querySelector('.reset-button');
let soundBtn = document.querySelector('#key-sound');
let t_left = document.querySelector('.t-left');
let error = document.querySelector('.error');
let wpm = document.querySelector('.wpm');
let cpm = document.querySelector('.cpm');
let resultOverlay = document.querySelector('.result-overlay');
let resultReset = document.querySelector('.result-reset');
let typingText = document.querySelector('.type_content p');
let progressBar = document.querySelector('.progress-bar');
let statusDot = document.querySelector('.status-dot');
let statusText = document.querySelector('.status-text');

let installPrompt = null;
const installButton = document.querySelector('.install-app');

window.addEventListener('beforeinstallprompt', (event) => {
    event.preventDefault();
    installPrompt = event;
    installButton.hidden = false;
});

installButton.addEventListener('click', async () => {
    if (!installPrompt) return;
    installPrompt.prompt();
    await installPrompt.userChoice;
    installPrompt = null;
    installButton.hidden = true;
});

window.addEventListener('appinstalled', () => {
    installPrompt = null;
    installButton.hidden = true;
});

if ('serviceWorker' in navigator) {
    window.addEventListener('load', () => {
        navigator.serviceWorker.register('./sw.js')
            .then((registration) => {
                registration.update();
                setInterval(() => registration.update(), 60 * 1000);
            })
            .catch(console.error);
    });

    let refreshing = false;
    navigator.serviceWorker.addEventListener('controllerchange', () => {
        if (refreshing) return;
        refreshing = true;
        window.location.reload();
    });

    navigator.serviceWorker.ready.then((registration) => {
        registration.addEventListener('updatefound', () => {
            const worker = registration.installing;
            if (!worker) return;

            worker.addEventListener('statechange', () => {
                if (worker.state === 'installed' && navigator.serviceWorker.controller) {
                    worker.postMessage('SKIP_WAITING');
                }
            });
        });
    });
}

let letterIndex = 0;
let mistakes = 0;
let isTyping = false;
let maxTime = 60;
let timeleft = maxTime;
let time;
let testFinished = false;

let correctType = new Audio('type.mp3');
let IncorrectType = new Audio('wrong.mp3');
correctType.preload = 'auto';
IncorrectType.preload = 'auto';
correctType.muted = false;
IncorrectType.muted = false;

function playKeySound(audio) {
    if (!soundBtn.checked) return;

    audio.pause();
    audio.currentTime = 0;
    const playPromise = audio.play();
    if (playPromise) {
        playPromise.catch(() => {});
    }
}


// ------------ SOUND MUTE/UNMUTE SYSTEM --------------
soundBtn.addEventListener("change", () => {
    const isOn = soundBtn.checked;
    correctType.muted = !isOn;
    IncorrectType.muted = !isOn;
});


// ------------ LOAD RANDOM PARAGRAPH -----------------
const loadPera = () => {
    let random_Pera = Math.floor(Math.random() * article.length);
    type_content.innerHTML = "";

    article[random_Pera].split('').forEach(element => {
        type_content.insertAdjacentHTML('beforeend', `<span>${element}</span>`);
    });

    type_content.querySelectorAll("span")[0].classList.add("active");

    if (!window.matchMedia('(pointer: coarse)').matches) {
        input.focus();
    }
};

typingText.addEventListener('click', () => input.focus());
typingText.addEventListener('touchstart', () => input.focus(), { passive: true });


// ------------ HANDLE TYPING --------------------------
input.addEventListener('input', (e) => {
    if (testFinished) return;

    let char = type_content.querySelectorAll('span');
    let typedChar = e.data;
    if (!typedChar && e.inputType !== "deleteContentBackward") {
        typedChar = input.value.slice(-1);
    }

    if (!isTyping) {
        time = setInterval(timeSetup, 1000);
        isTyping = true;
        statusDot.classList.add('live');
        statusDot.classList.remove('done');
        statusText.textContent = 'In progress';
    }

    // BACKSPACE DETECTION
    if (e.inputType === "deleteContentBackward") {
        input.value = "";
        if (letterIndex > 0) {
            letterIndex--;

            if (char[letterIndex].classList.contains("incorrect")) {
                mistakes--;
            }

            char[letterIndex].classList.remove("correct", "incorrect");
        }

        updateStats();
        return;
    }


    // NORMAL TYPING
    if (letterIndex < char.length) {
        input.value = "";

        if (typedChar === char[letterIndex].textContent) {
            char[letterIndex].classList.add("correct");
            playKeySound(correctType);
        } else {
            char[letterIndex].classList.add("incorrect");
            mistakes++;
            playKeySound(IncorrectType);
        }

        letterIndex++;

        char.forEach(span => span.classList.remove("active"));
        if (letterIndex < char.length) {
            char[letterIndex].classList.add("active");
        }

        updateStats();

        if (letterIndex === char.length) {
            finishTest();
        }
    }
});


// ------------ UPDATE CPM + ERROR ---------------------
function updateStats() {
    error.innerText = mistakes;
    cpm.innerText = letterIndex - mistakes;
    let progress = charLength() ? (letterIndex / charLength()) * 100 : 0;
    progressBar.style.width = `${progress}%`;
}

function charLength() {
    return type_content.querySelectorAll('span').length;
}


// ------------ TIMER FUNCTION -------------------------
const timeSetup = () => {
    if (testFinished) return;

    if (timeleft > 0) {

        timeleft--;
        t_left.innerText = timeleft;

        let timeSpent = maxTime - timeleft;

        if (timeSpent > 0) {
            let wpmCalc = Math.round(((letterIndex - mistakes) / 5) / (timeSpent / 60));
            wpm.innerText = wpmCalc;
        }

    } else {
        finishTest();
    }
};


// ------------ SHOW FINAL RESULT ----------------------
function finishTest() {
    if (testFinished) return;

    testFinished = true;
    clearInterval(time);
    input.blur();

    let timeSpent = maxTime - timeleft;
    if (timeSpent < 1) timeSpent = 1;

    let finalCpm = Math.max(0, letterIndex - mistakes);
    let finalWpm = Math.round((finalCpm / 5) / (timeSpent / 60));
    let accuracy = letterIndex > 0
        ? Math.round(((letterIndex - mistakes) / letterIndex) * 100)
        : 100;

    wpm.innerText = finalWpm;
    cpm.innerText = finalCpm;
    progressBar.style.width = '100%';
    statusDot.classList.remove('live');
    statusDot.classList.add('done');
    statusText.textContent = 'Completed';

    document.querySelector('.result-wpm').textContent = finalWpm;
    document.querySelector('.result-cpm').textContent = finalCpm;
    document.querySelector('.result-accuracy').textContent = `${accuracy}%`;
    document.querySelector('.result-errors').textContent = mistakes;

    resultOverlay.classList.add('show');
    resultOverlay.setAttribute('aria-hidden', 'false');
}


function resetTest() {
    clearInterval(time);

    letterIndex = 0;
    mistakes = 0;
    isTyping = false;
    testFinished = false;
    timeleft = maxTime;

    wpm.innerText = "0";
    error.innerText = "0";
    cpm.innerText = "0";
    t_left.innerText = maxTime;
    progressBar.style.width = '0%';
    statusDot.classList.remove('live', 'done');
    statusText.textContent = 'Ready';

    input.value = "";
    resultOverlay.classList.remove('show');
    resultOverlay.setAttribute('aria-hidden', 'true');

    loadPera();
}


// ------------ RESET BUTTON ----------------------------
resetBtn.addEventListener('click', () => {
    resetTest();
});

resultReset.addEventListener('click', resetTest);


// INITIAL LOAD
loadPera();
