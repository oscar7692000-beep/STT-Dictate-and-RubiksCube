/**
 * AURORA CUBE - MAIN APPLICATION
 * Coordinates states, page switching, UI updates,
 * timer systems, keyboard events, and the tutorial walkthrough.
 */

document.addEventListener('DOMContentLoaded', () => {
  // --- STATE VARIABLES ---
  let currentTab = 'play';
  
  // Game state
  let gameStarted = false;
  let gameTimerInterval = null;
  let gameStartTime = 0;
  let gameMovesCount = 0;
  let isScrambled = false;
  
  // Logical Cubes and Renderers
  let playCube, playRenderer;
  let learnCube, learnRenderer;
  let algCube, algRenderer;
  
  // Tutorial State
  let currentStepIdx = 0;
  let currentSelectedAlg = null;
  let isTutorialPlaying = false;
  let tutorialCancelToken = false;
  
  // Alg Library State
  let librarySelectedAlg = "R U R' U'";
  let librarySelectedName = "性感右手法 (Sexy Move)";
  let isLibraryPlaying = false;

  // --- INITIALIZE CUBES & RENDERERS ---
  function initApp() {
    // 1. Play Cube
    playCube = new RubiksCube();
    playRenderer = new CubeRenderer('canvas-container-play', playCube, true);
    
    // 2. Learn Cube
    learnCube = new RubiksCube();
    learnRenderer = new CubeRenderer('canvas-container-learn', learnCube, false);
    
    // 3. Alg Cube
    algCube = new RubiksCube();
    algRenderer = new CubeRenderer('canvas-container-alg', algCube, false);
    
    // Initial UI load
    setupTabSwitching();
    setupPlayControls();
    setupTutorialControls();
    setupLibraryControls();
    setupKeyboardShortcuts();
    
    // Load Step 1 of tutorial
    loadTutorialStep(0);
    
    // Init Library view
    selectLibraryAlgorithm("R U R' U'", "性感右手法 (Sexy Move)");
    
    // Set view reset actions
    document.getElementById('btn-zoom-in').addEventListener('click', () => playRenderer.zoomIn());
    document.getElementById('btn-zoom-out').addEventListener('click', () => playRenderer.zoomOut());
    document.getElementById('btn-reset-view').addEventListener('click', () => playRenderer.resetView());
    
    // Listen to manual drag turns from playRenderer
    window.addEventListener('cubeturn', (e) => {
      handleMovePerformed(e.detail.move);
    });
  }

  // --- TAB SWITCHING ---
  function setupTabSwitching() {
    const navButtons = document.querySelectorAll('.nav-btn');
    const tabPanes = document.querySelectorAll('.tab-pane');
    
    const titles = {
      'play': { title: '3D 自由遊玩', subtitle: '點擊或拖曳魔方，或者使用鍵盤轉動它！' },
      'learn': { title: '循序解法教學', subtitle: '選擇步驟並播放動作示範，一步步學會解法。' },
      'algorithms': { title: '常用公式庫', subtitle: '點擊公式播放示範，快速掌握進階手法。' }
    };
    
    navButtons.forEach(btn => {
      btn.addEventListener('click', () => {
        const tab = btn.getAttribute('data-tab');
        if (tab === currentTab) return;
        
        // Update active buttons
        navButtons.forEach(b => b.classList.remove('active'));
        btn.classList.add('active');
        
        // Update active panes
        tabPanes.forEach(pane => pane.classList.remove('active'));
        document.getElementById(`tab-${tab}`).classList.add('active');
        
        currentTab = tab;
        
        // Update Titles
        document.getElementById('current-section-title').innerText = titles[tab].title;
        document.getElementById('current-section-subtitle').innerText = titles[tab].subtitle;
        
        // Stop any running animations
        stopTutorialAnimation();
        stopLibraryAnimation();
        
        // Resize Three.js viewports to match new display sizing
        setTimeout(() => {
          if (currentTab === 'play') playRenderer.onWindowResize();
          else if (currentTab === 'learn') {
            learnRenderer.onWindowResize();
            resetTutorialCube();
          }
          else if (currentTab === 'algorithms') {
            algRenderer.onWindowResize();
            resetLibraryCube();
          }
        }, 50);
      });
    });
  }

  // --- PLAY MODE LOGIC ---
  function setupPlayControls() {
    // Scramble
    document.getElementById('btn-scramble').addEventListener('click', () => {
      stopGameTimer();
      resetGameStats();
      
      const scrambleMoves = playCube.generateScramble();
      // Execute instantly on logic and sync renderer to prevent waiting
      playCube.executeMoves(scrambleMoves);
      playRenderer.syncWithLogic();
      
      isScrambled = true;
      document.getElementById('victory-screen').classList.remove('show');
      showStatusHint("魔方已打亂！轉動任意一步開始計時。");
    });
    
    // Reset
    document.getElementById('btn-reset').addEventListener('click', () => {
      stopGameTimer();
      resetGameStats();
      playCube.reset();
      playRenderer.syncWithLogic();
      document.getElementById('victory-screen').classList.remove('show');
      showStatusHint("魔方已重設。");
    });
    
    // Victory Scramble
    document.getElementById('btn-victory-scramble').addEventListener('click', () => {
      document.getElementById('victory-screen').classList.remove('show');
      document.getElementById('btn-scramble').click();
    });
    
    // Face turns buttons
    document.querySelectorAll('.turn-btn').forEach(btn => {
      btn.addEventListener('click', () => {
        const move = btn.getAttribute('data-move');
        if (playRenderer.isAnimating) return;
        
        handleMovePerformed(move);
        playRenderer.animateMove(move);
      });
    });
  }

  function resetGameStats() {
    gameMovesCount = 0;
    document.getElementById('game-moves').innerText = '0';
    document.getElementById('game-timer').innerText = '00:00.0';
    gameStarted = false;
    isScrambled = false;
  }

  function startGameTimer() {
    gameStartTime = performance.now();
    gameTimerInterval = setInterval(() => {
      const elapsed = performance.now() - gameStartTime;
      document.getElementById('game-timer').innerText = formatTime(elapsed);
    }, 100);
    gameStarted = true;
  }

  function stopGameTimer() {
    if (gameTimerInterval) {
      clearInterval(gameTimerInterval);
      gameTimerInterval = null;
    }
  }

  function formatTime(ms) {
    const totalSeconds = ms / 1000;
    const minutes = Math.floor(totalSeconds / 60);
    const seconds = Math.floor(totalSeconds % 60);
    const tenths = Math.floor((ms % 1000) / 100);
    
    const minStr = minutes.toString().padStart(2, '0');
    const secStr = seconds.toString().padStart(2, '0');
    
    return `${minStr}:${secStr}.${tenths}`;
  }

  function handleMovePerformed(move) {
    if (isScrambled && !gameStarted) {
      startGameTimer();
    }
    
    if (gameStarted) {
      gameMovesCount++;
      document.getElementById('game-moves').innerText = gameMovesCount;
    }
    
    // Check solve state after move finishes
    setTimeout(() => {
      if (isScrambled && gameStarted && playCube.isSolved()) {
        stopGameTimer();
        gameStarted = false;
        
        // Show Victory Overlay
        const finalTime = document.getElementById('game-timer').innerText;
        document.getElementById('victory-time').innerText = finalTime;
        document.getElementById('victory-moves').innerText = gameMovesCount;
        document.getElementById('victory-screen').classList.add('show');
        isScrambled = false;
      }
    }, 300);
  }

  function showStatusHint(msg) {
    const subtitle = document.getElementById('current-section-subtitle');
    const originalText = subtitle.innerText;
    subtitle.innerHTML = `<span style="color: var(--accent); font-weight: 600;">${msg}</span>`;
    setTimeout(() => {
      subtitle.innerText = originalText;
    }, 3000);
  }

  // --- KEYBOARD SHORTCUTS ---
  function setupKeyboardShortcuts() {
    window.addEventListener('keydown', (e) => {
      if (currentTab !== 'play' || playRenderer.isAnimating) return;
      
      const key = e.key.toLowerCase();
      const isShift = e.shiftKey;
      
      const keyMap = {
        'u': isShift ? "U'" : "U",
        'd': isShift ? "D'" : "D",
        'r': isShift ? "R'" : "R",
        'l': isShift ? "L'" : "L",
        'f': isShift ? "F'" : "F",
        'b': isShift ? "B'" : "B"
      };
      
      const move = keyMap[key];
      if (move) {
        e.preventDefault();
        handleMovePerformed(move);
        playRenderer.animateMove(move);
      }
    });
  }

  // --- TUTORIAL / LEARN LOGIC ---
  function setupTutorialControls() {
    // Navigation
    document.getElementById('btn-prev-step').addEventListener('click', () => {
      if (currentStepIdx > 0) {
        loadTutorialStep(currentStepIdx - 1);
      }
    });
    
    document.getElementById('btn-next-step').addEventListener('click', () => {
      if (currentStepIdx < TutorialSteps.length - 1) {
        loadTutorialStep(currentStepIdx + 1);
      }
    });
    
    // Play button
    const playBtn = document.getElementById('btn-tut-play');
    const pauseBtn = document.getElementById('btn-tut-pause');
    const resetBtn = document.getElementById('btn-tut-reset');
    
    playBtn.addEventListener('click', () => {
      if (!currentSelectedAlg) return;
      playTutorialAlgorithm(currentSelectedAlg.formula);
    });
    
    pauseBtn.addEventListener('click', () => {
      pauseTutorialAnimation();
    });
    
    resetBtn.addEventListener('click', () => {
      resetTutorialCube();
    });
    
    // Build Navigation Dots
    const dotsContainer = document.getElementById('step-dots-container');
    dotsContainer.innerHTML = '';
    TutorialSteps.forEach((step, idx) => {
      const dot = document.createElement('div');
      dot.className = `step-dot ${idx === 0 ? 'active' : ''}`;
      dot.addEventListener('click', () => {
        loadTutorialStep(idx);
      });
      dotsContainer.appendChild(dot);
    });
  }

  function loadTutorialStep(stepIdx) {
    stopTutorialAnimation();
    currentStepIdx = stepIdx;
    const step = TutorialSteps[stepIdx];
    
    // Update active nav buttons
    document.getElementById('btn-prev-step').disabled = stepIdx === 0;
    document.getElementById('btn-next-step').disabled = stepIdx === TutorialSteps.length - 1;
    
    // Update step dots
    const dots = document.querySelectorAll('.step-dot');
    dots.forEach((dot, idx) => {
      dot.classList.remove('active');
      if (idx === stepIdx) dot.classList.add('active');
      else if (idx < stepIdx) dot.classList.add('completed');
      else dot.classList.remove('completed');
    });
    
    // Update Indicator Text
    document.getElementById('step-number-indicator').innerText = `步驟 ${stepIdx + 1} / ${TutorialSteps.length}`;
    
    // Render Step Details
    document.getElementById('step-title').innerText = step.title;
    document.getElementById('step-difficulty').innerText = step.difficulty;
    document.getElementById('step-objective-text').innerText = step.objective;
    document.getElementById('step-instructions').innerHTML = step.instructions;
    
    // Adjust difficulty color
    const badge = document.getElementById('step-difficulty');
    if (step.difficulty.includes("入門")) {
      badge.style.background = "rgba(34, 197, 94, 0.12)";
      badge.style.color = "var(--rubik-green)";
      badge.style.borderColor = "rgba(34, 197, 94, 0.2)";
    } else if (step.difficulty.includes("中等")) {
      badge.style.background = "rgba(250, 204, 21, 0.12)";
      badge.style.color = "var(--rubik-yellow)";
      badge.style.borderColor = "rgba(250, 204, 21, 0.2)";
    } else {
      badge.style.background = "rgba(239, 68, 68, 0.12)";
      badge.style.color = "var(--rubik-red)";
      badge.style.borderColor = "rgba(239, 68, 68, 0.2)";
    }
    
    // Render Algorithms
    const algList = document.getElementById('step-alg-list');
    algList.innerHTML = '';
    
    step.algorithms.forEach((alg, aIdx) => {
      const item = document.createElement('div');
      item.className = `alg-item ${aIdx === 0 ? 'active' : ''}`;
      item.innerHTML = `
        <div class="alg-item-info">
          <span class="alg-item-name">${alg.name}</span>
          <span class="alg-item-trigger">點擊選定</span>
        </div>
        <div class="alg-item-code">${alg.formula}</div>
      `;
      
      item.addEventListener('click', () => {
        document.querySelectorAll('.alg-item').forEach(x => x.classList.remove('active'));
        item.classList.add('active');
        selectTutorialAlgorithm(alg);
      });
      
      algList.appendChild(item);
    });
    
    // Select first algorithm by default
    selectTutorialAlgorithm(step.algorithms[0]);
    
    // Setup demonstration cube state
    resetTutorialCube();
  }

  function selectTutorialAlgorithm(alg) {
    stopTutorialAnimation();
    currentSelectedAlg = alg;
    
    // Render formula letters in visualizer
    const sequenceContainer = document.getElementById('alg-sequence-display');
    sequenceContainer.innerHTML = '';
    
    if (alg && alg.formula) {
      const moves = learnCube.parseAlgorithm(alg.formula);
      moves.forEach((move, mIdx) => {
        const span = document.createElement('span');
        span.className = 'alg-char';
        span.innerText = move;
        span.id = `tut-char-${mIdx}`;
        sequenceContainer.appendChild(span);
      });
    }
    
    document.getElementById('tutorial-status-text').innerText = alg ? `${alg.desc}` : "請選擇公式以播放示範";
  }

  function resetTutorialCube() {
    stopTutorialAnimation();
    
    learnCube.reset();
    
    // Apply step setup sequence (if defined) instantly without animation
    const step = TutorialSteps[currentStepIdx];
    if (step && step.setup) {
      const setupMoves = learnCube.parseAlgorithm(step.setup);
      learnCube.executeMoves(setupMoves);
    }
    
    learnRenderer.syncWithLogic();
    
    // Reset highlights in sequence display
    document.querySelectorAll('.alg-char').forEach(span => {
      span.className = 'alg-char';
    });
  }

  function stopTutorialAnimation() {
    isTutorialPlaying = false;
    tutorialCancelToken = true;
    
    document.getElementById('btn-tut-play').style.display = 'inline-flex';
    document.getElementById('btn-tut-pause').style.display = 'none';
  }

  function pauseTutorialAnimation() {
    isTutorialPlaying = false;
    tutorialCancelToken = true;
    
    document.getElementById('btn-tut-play').style.display = 'inline-flex';
    document.getElementById('btn-tut-pause').style.display = 'none';
    document.getElementById('tutorial-status-text').innerText = "動作已暫停。";
  }

  async function playTutorialAlgorithm(algStr) {
    if (isTutorialPlaying) return;
    
    isTutorialPlaying = true;
    tutorialCancelToken = false;
    
    document.getElementById('btn-tut-play').style.display = 'none';
    document.getElementById('btn-tut-pause').style.display = 'inline-flex';
    
    const moves = learnCube.parseAlgorithm(algStr);
    
    // Reset highlights
    document.querySelectorAll('.alg-char').forEach(span => {
      span.className = 'alg-char';
    });
    
    for (let i = 0; i < moves.length; i++) {
      if (tutorialCancelToken) break;
      
      const move = moves[i];
      
      // Highlight currently executing char
      const charEl = document.getElementById(`tut-char-${i}`);
      if (charEl) {
        charEl.classList.add('active');
        document.getElementById('tutorial-status-text').innerText = `正在示範轉動：${move}`;
      }
      
      // Run animation and wait for completion
      await new Promise(resolve => {
        learnRenderer.animateMove(move, resolve);
      });
      
      if (charEl) {
        charEl.classList.remove('active');
        charEl.classList.add('completed');
      }
      
      // Delay between steps
      await new Promise(resolve => setTimeout(resolve, 300));
    }
    
    stopTutorialAnimation();
    if (!tutorialCancelToken) {
      document.getElementById('tutorial-status-text').innerText = "示範完畢！";
    }
  }

  // --- ALGORITHMS LIBRARY MODE LOGIC ---
  function setupLibraryControls() {
    // Select cards
    document.querySelectorAll('.alg-card-btn').forEach(btn => {
      btn.addEventListener('click', () => {
        document.querySelectorAll('.alg-card-btn').forEach(x => x.classList.remove('active'));
        btn.classList.add('active');
        
        const alg = btn.getAttribute('data-alg');
        const name = btn.getAttribute('data-name');
        
        selectLibraryAlgorithm(alg, name);
      });
    });
    
    // Play button
    document.getElementById('btn-alg-play').addEventListener('click', () => {
      playLibraryAlgorithm();
    });
    
    // Reset button
    document.getElementById('btn-alg-reset').addEventListener('click', () => {
      resetLibraryCube();
    });
    
    // Apply button
    document.getElementById('btn-alg-apply-play').addEventListener('click', () => {
      applyLibraryAlgorithmToPlay();
    });
  }

  function selectLibraryAlgorithm(alg, name) {
    stopLibraryAnimation();
    
    librarySelectedAlg = alg;
    librarySelectedName = name;
    
    document.getElementById('alg-viewer-title-text').innerText = name;
    document.getElementById('alg-viewer-moves-text').innerText = `公式: ${alg}`;
    
    resetLibraryCube();
  }

  function resetLibraryCube() {
    stopLibraryAnimation();
    algCube.reset();
    algRenderer.syncWithLogic();
  }

  function stopLibraryAnimation() {
    isLibraryPlaying = false;
  }

  async function playLibraryAlgorithm() {
    if (isLibraryPlaying) return;
    
    isLibraryPlaying = true;
    
    // Reset cube before starting the animation
    algCube.reset();
    algRenderer.syncWithLogic();
    
    const moves = algCube.parseAlgorithm(librarySelectedAlg);
    
    for (let i = 0; i < moves.length; i++) {
      if (!isLibraryPlaying) break;
      
      const move = moves[i];
      await new Promise(resolve => {
        algRenderer.animateMove(move, resolve);
      });
      await new Promise(resolve => setTimeout(resolve, 350));
    }
    
    isLibraryPlaying = false;
  }

  function applyLibraryAlgorithmToPlay() {
    // 1. Switch tab to Play
    document.getElementById('btn-tab-play').click();
    
    // 2. Play the moves sequence sequentially on the main play cube
    const moves = playCube.parseAlgorithm(librarySelectedAlg);
    
    const playSequentially = async () => {
      for (let i = 0; i < moves.length; i++) {
        const move = moves[i];
        if (playRenderer.isAnimating) {
          // Wait briefly if it's animating
          await new Promise(resolve => setTimeout(resolve, 100));
          i--;
          continue;
        }
        handleMovePerformed(move);
        await new Promise(resolve => {
          playRenderer.animateMove(move, resolve);
        });
        await new Promise(resolve => setTimeout(resolve, 200));
      }
      showStatusHint(`公式「${librarySelectedName}」已套用完成！`);
    };
    
    setTimeout(playSequentially, 300);
  }

  // --- INITIALIZE ON PAGE LOAD ---
  initApp();
});
