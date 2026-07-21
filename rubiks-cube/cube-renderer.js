/**
 * AURORA CUBE - 3D RENDERER
 * Handles rendering the Rubik's Cube in 3D using Three.js.
 * Supports orbit camera controls, layer rotation animations,
 * and mouse/touch raycasting to drag-and-turn cube faces.
 */

class CubeRenderer {
  constructor(containerId, cubeLogic, interactive = true) {
    this.container = document.getElementById(containerId);
    this.cube = cubeLogic;
    this.interactive = interactive;
    
    this.cubieMeshes = [];
    this.isAnimating = false;
    this.animationQueue = [];
    
    // Drag detection state
    this.dragStartCubie = null;
    this.dragStartNormal = null;
    this.isDraggingCube = false;
    
    this.initThree();
    this.createLights();
    this.buildCubeMeshes();
    this.animate();
    
    if (this.interactive) {
      this.setupInteraction();
    }
    
    // Listen to resize
    window.addEventListener('resize', () => this.onWindowResize());
  }

  initThree() {
    this.scene = new THREE.Scene();
    
    // Premium dark gradient background simulation
    // Three.js background is transparent to let CSS background show through
    this.camera = new THREE.PerspectiveCamera(
      45,
      this.container.clientWidth / this.container.clientHeight,
      0.1,
      100
    );
    this.camera.position.set(5, 5, 8);
    
    this.renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true });
    this.renderer.setSize(this.container.clientWidth, this.container.clientHeight);
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    this.renderer.shadowMap.enabled = true;
    
    // Clear previous contents
    this.container.innerHTML = '';
    this.container.appendChild(this.renderer.domElement);
    
    // Orbit Controls
    this.controls = new THREE.OrbitControls(this.camera, this.renderer.domElement);
    this.controls.enableDamping = true;
    this.controls.dampingFactor = 0.05;
    this.controls.minDistance = 4;
    this.controls.maxDistance = 15;
    this.controls.enablePan = false;
  }

  createLights() {
    // Ambient light
    const ambientLight = new THREE.AmbientLight(0xffffff, 0.6);
    this.scene.add(ambientLight);
    
    // Key directional light
    const dirLight1 = new THREE.DirectionalLight(0xffffff, 0.8);
    dirLight1.position.set(8, 12, 10);
    this.scene.add(dirLight1);
    
    // Fill directional light (cooler tint)
    const dirLight2 = new THREE.DirectionalLight(0xc3dafe, 0.4);
    dirLight2.position.set(-8, -5, -6);
    this.scene.add(dirLight2);
  }

  buildCubeMeshes() {
    // Clear existing
    this.cubieMeshes.forEach(mesh => this.scene.remove(mesh));
    this.cubieMeshes = [];
    
    // Sticker Colors
    const colorHexMap = {
      'red': 0xef4444,
      'orange': 0xf97316,
      'yellow': 0xfacc15,
      'white': 0xfafafa,
      'green': 0x22c55e,
      'blue': 0x3b82f6
    };
    
    // Outer plastic box geometry
    const boxGeometry = new THREE.BoxGeometry(0.96, 0.96, 0.96);
    const boxMaterial = new THREE.MeshStandardMaterial({
      color: 0x111622,
      roughness: 0.4,
      metalness: 0.1
    });
    
    this.cube.cubies.forEach(cubie => {
      // Create a Group for the cubie
      const cubieGroup = new THREE.Group();
      cubieGroup.userData = { 
        id: cubie.id,
        homeX: cubie.homeX,
        homeY: cubie.homeY,
        homeZ: cubie.homeZ
      };
      
      // Position cubie group
      cubieGroup.position.set(cubie.x, cubie.y, cubie.z);
      
      // Internal core mesh (black plastic box)
      const coreMesh = new THREE.Mesh(boxGeometry, boxMaterial);
      cubieGroup.add(coreMesh);
      
      // Add stickers on outer faces
      const stickerGeo = new THREE.BoxGeometry(0.82, 0.82, 0.02); // very thin box is better than plane to prevent z-fighting
      
      cubie.faces.forEach(face => {
        // Only draw stickers on original outer faces of this cubie
        const wasOuter = (cubie.homeX === 1 && face.name === 'R') ||
                        (cubie.homeX === -1 && face.name === 'L') ||
                        (cubie.homeY === 1 && face.name === 'U') ||
                        (cubie.homeY === -1 && face.name === 'D') ||
                        (cubie.homeZ === 1 && face.name === 'F') ||
                        (cubie.homeZ === -1 && face.name === 'B');
                        
        if (wasOuter) {
          const stickerMat = new THREE.MeshStandardMaterial({
            color: colorHexMap[face.color],
            roughness: 0.15,
            metalness: 0.05,
            clearcoat: 0.5,
            clearcoatRoughness: 0.1
          });
          
          const stickerMesh = new THREE.Mesh(stickerGeo, stickerMat);
          
          // Position and rotate sticker based on direction
          if (face.dx === 1) { // R
            stickerMesh.position.set(0.48, 0, 0);
            stickerMesh.rotation.y = Math.PI / 2;
          } else if (face.dx === -1) { // L
            stickerMesh.position.set(-0.48, 0, 0);
            stickerMesh.rotation.y = -Math.PI / 2;
          } else if (face.dy === 1) { // U
            stickerMesh.position.set(0, 0.48, 0);
            stickerMesh.rotation.x = -Math.PI / 2;
          } else if (face.dy === -1) { // D
            stickerMesh.position.set(0, -0.48, 0);
            stickerMesh.rotation.x = Math.PI / 2;
          } else if (face.dz === 1) { // F
            stickerMesh.position.set(0, 0, 0.48);
          } else if (face.dz === -1) { // B
            stickerMesh.position.set(0, 0, -0.48);
            stickerMesh.rotation.y = Math.PI;
          }
          
          // Tag sticker with its face normal vector for raycasting
          stickerMesh.userData = { dx: face.dx, dy: face.dy, dz: face.dz, isSticker: true };
          cubieGroup.add(stickerMesh);
        }
      });
      
      this.scene.add(cubieGroup);
      this.cubieMeshes.push(cubieGroup);
    });
  }

  /**
   * Syncs 3D mesh positions and rotations directly with the logic state.
   * Useful for immediate updates (e.g. resets, fast-scrambles).
   */
  syncWithLogic() {
    this.cubieMeshes.forEach(mesh => {
      const id = mesh.userData.id;
      const cubieData = this.cube.cubies.find(c => c.id === id);
      if (cubieData) {
        mesh.position.set(cubieData.x, cubieData.y, cubieData.z);
        // Reset rotation and align to face normal vectors
        mesh.rotation.set(0, 0, 0);
        
        // Find rotation needed to align faces
        // Since we rotate the vector directions in logic, we can compute the orientation.
        // But since we also have physical rotation animations, a simpler way is:
        // Build rotation matrix from the cubie's current face vectors.
        // We know standard face normals are (1,0,0), (0,1,0), (0,0,1).
        // The current rotated vectors in cubieData correspond to the columns of the rotation matrix!
        const rFace = cubieData.faces.find(f => f.name === 'R');
        const uFace = cubieData.faces.find(f => f.name === 'U');
        const fFace = cubieData.faces.find(f => f.name === 'F');
        
        if (rFace && uFace && fFace) {
          const matrix = new THREE.Matrix4();
          matrix.set(
            rFace.dx, uFace.dx, fFace.dx, 0,
            rFace.dy, uFace.dy, fFace.dy, 0,
            rFace.dz, uFace.dz, fFace.dz, 0,
            0,        0,        0,        1
          );
          mesh.setRotationFromMatrix(matrix);
        }
      }
    });
  }

  /**
   * Smoothly animates a single move (e.g., U, R', F2)
   */
  animateMove(moveStr, callback) {
    if (this.isAnimating) {
      this.animationQueue.push({ moveStr, callback });
      return;
    }
    
    this.isAnimating = true;
    
    const base = moveStr.charAt(0).toUpperCase();
    const modifier = moveStr.substring(1);
    
    const isInverse = modifier.includes("'");
    const isDouble = modifier.includes("2");
    
    let axis, layerValue, angleSign;
    
    switch (base) {
      case 'R':
        axis = 'x';
        layerValue = 1;
        angleSign = isInverse ? 1 : -1;
        break;
      case 'L':
        axis = 'x';
        layerValue = -1;
        angleSign = isInverse ? -1 : 1;
        break;
      case 'U':
        axis = 'y';
        layerValue = 1;
        angleSign = isInverse ? 1 : -1;
        break;
      case 'D':
        axis = 'y';
        layerValue = -1;
        angleSign = isInverse ? -1 : 1;
        break;
      case 'F':
        axis = 'z';
        layerValue = 1;
        angleSign = isInverse ? 1 : -1;
        break;
      case 'B':
        axis = 'z';
        layerValue = -1;
        angleSign = isInverse ? -1 : 1;
        break;
      default:
        this.isAnimating = false;
        if (callback) callback();
        return;
    }
    
    // Find meshes in the target layer
    const meshesInLayer = [];
    this.cubieMeshes.forEach(mesh => {
      // Find the current position of the cubie mesh in grid units
      const meshGridCoord = axis === 'x' ? mesh.position.x : (axis === 'y' ? mesh.position.y : mesh.position.z);
      if (Math.round(meshGridCoord) === layerValue) {
        meshesInLayer.push(mesh);
      }
    });
    
    // Create temporary pivot group
    const pivot = new THREE.Group();
    this.scene.add(pivot);
    
    // Attach meshes to pivot
    meshesInLayer.forEach(mesh => {
      pivot.attach(mesh);
    });
    
    // Set up animation parameters
    const totalRotation = (Math.PI / 2) * angleSign * (isDouble ? 2 : 1);
    const duration = 250; // ms
    const startTime = performance.now();
    
    const updateRotation = (time) => {
      const elapsed = time - startTime;
      const progress = Math.min(elapsed / duration, 1);
      
      // Easing: easeInOutQuad
      const t = progress < 0.5 ? 2 * progress * progress : 1 - Math.pow(-2 * progress + 2, 2) / 2;
      
      const currentAngle = totalRotation * t;
      
      // Reset pivot rotation
      pivot.rotation.set(0, 0, 0);
      if (axis === 'x') pivot.rotation.x = currentAngle;
      else if (axis === 'y') pivot.rotation.y = currentAngle;
      else if (axis === 'z') pivot.rotation.z = currentAngle;
      
      if (progress < 1) {
        requestAnimationFrame(updateRotation);
      } else {
        // Animation Complete
        // 1. Apply move to logic model (which updates logical coords)
        this.cube.move(moveStr);
        
        // 2. Detach meshes back to scene
        meshesInLayer.forEach(mesh => {
          this.scene.attach(mesh);
        });
        
        // 3. Remove pivot group
        this.scene.remove(pivot);
        
        // 4. Force rounding coordinates to avoid floating point drift
        this.cubieMeshes.forEach(mesh => {
          mesh.position.x = Math.round(mesh.position.x);
          mesh.position.y = Math.round(mesh.position.y);
          mesh.position.z = Math.round(mesh.position.z);
        });
        
        this.isAnimating = false;
        
        // Execute callback
        if (callback) callback();
        
        // Check next animation in queue
        if (this.animationQueue.length > 0) {
          const next = this.animationQueue.shift();
          this.animateMove(next.moveStr, next.callback);
        }
      }
    };
    
    requestAnimationFrame(updateRotation);
  }

  /**
   * Main render loop
   */
  animate() {
    requestAnimationFrame(() => this.animate());
    
    if (this.controls) {
      this.controls.update();
    }
    
    if (this.renderer && this.scene && this.camera) {
      this.renderer.render(this.scene, this.camera);
    }
  }

  onWindowResize() {
    if (!this.container || !this.camera || !this.renderer) return;
    this.camera.aspect = this.container.clientWidth / this.container.clientHeight;
    this.camera.updateProjectionMatrix();
    this.renderer.setSize(this.container.clientWidth, this.container.clientHeight);
  }

  zoomIn() {
    this.camera.position.multiplyScalar(0.9);
  }

  zoomOut() {
    this.camera.position.multiplyScalar(1.1);
  }

  resetView() {
    this.controls.reset();
    this.camera.position.set(5, 5, 8);
  }

  /**
   * Set up raycasting and mouse drag-and-turn events
   */
  setupInteraction() {
    const raycaster = new THREE.Raycaster();
    const mouse = new THREE.Vector2();
    
    const onMouseDown = (event) => {
      if (this.isAnimating) return;
      
      // Calculate mouse position in normalized device coordinates
      const rect = this.renderer.domElement.getBoundingClientRect();
      mouse.x = ((event.clientX - rect.left) / rect.width) * 2 - 1;
      mouse.y = -((event.clientY - rect.top) / rect.height) * 2 + 1;
      
      raycaster.setFromCamera(mouse, this.camera);
      
      // Intersect with all objects in scene
      const intersects = raycaster.intersectObjects(this.scene.children, true);
      
      // Find if we clicked on a sticker mesh
      const hitSticker = intersects.find(hit => hit.object.userData && hit.object.userData.isSticker);
      
      if (hitSticker) {
        // Disable camera rotation while dragging
        this.controls.enabled = false;
        this.isDraggingCube = true;
        
        // Find which cubie group this sticker belongs to
        let parentGroup = hitSticker.object.parent;
        this.dragStartCubie = {
          x: Math.round(parentGroup.position.x),
          y: Math.round(parentGroup.position.y),
          z: Math.round(parentGroup.position.z)
        };
        
        // Normal vector of clicked face in world coordinates
        // The normal vector is stored in sticker's userData: (dx, dy, dz)
        // To get world normal, we apply cubie group's rotation matrix to it
        const localNormal = new THREE.Vector3(
          hitSticker.object.userData.dx,
          hitSticker.object.userData.dy,
          hitSticker.object.userData.dz
        );
        localNormal.applyMatrix4(parentGroup.matrixWorld);
        localNormal.sub(parentGroup.position); // subtract position to make it purely direction
        localNormal.normalize();
        
        this.dragStartNormal = {
          x: Math.round(localNormal.x),
          y: Math.round(localNormal.y),
          z: Math.round(localNormal.z)
        };
      }
    };
    
    const onMouseUp = (event) => {
      if (!this.isDraggingCube) return;
      
      // Re-enable camera rotation
      this.controls.enabled = true;
      this.isDraggingCube = false;
      
      if (this.isAnimating || !this.dragStartCubie || !this.dragStartNormal) return;
      
      // Calculate mouse position on release
      const rect = this.renderer.domElement.getBoundingClientRect();
      mouse.x = ((event.clientX - rect.left) / rect.width) * 2 - 1;
      mouse.y = -((event.clientY - rect.top) / rect.height) * 2 + 1;
      
      raycaster.setFromCamera(mouse, this.camera);
      const intersects = raycaster.intersectObjects(this.scene.children, true);
      
      // Find the cubie group we released mouse on
      const hitSticker = intersects.find(hit => hit.object.userData && hit.object.userData.isSticker);
      
      if (hitSticker) {
        let parentGroup = hitSticker.object.parent;
        const dragEndCubie = {
          x: Math.round(parentGroup.position.x),
          y: Math.round(parentGroup.position.y),
          z: Math.round(parentGroup.position.z)
        };
        
        // Calculate coordinate difference between start and end cubie
        const dx = dragEndCubie.x - this.dragStartCubie.x;
        const dy = dragEndCubie.y - this.dragStartCubie.y;
        const dz = dragEndCubie.z - this.dragStartCubie.z;
        
        // If they dragged to a neighboring cubie
        if (Math.abs(dx) + Math.abs(dy) + Math.abs(dz) > 0) {
          const move = this.determineMoveFromDrag(
            this.dragStartCubie,
            this.dragStartNormal,
            { x: dx, y: dy, z: dz }
          );
          
          if (move) {
            // Trigger move event so app.js can count steps / trigger victory checks
            const event = new CustomEvent('cubeturn', { detail: { move } });
            window.dispatchEvent(event);
            
            this.animateMove(move);
          }
        }
      }
      
      this.dragStartCubie = null;
      this.dragStartNormal = null;
    };
    
    // Add event listeners to renderer canvas
    this.renderer.domElement.addEventListener('mousedown', onMouseDown);
    this.renderer.domElement.addEventListener('mouseup', onMouseUp);
    
    // Touch support for Mobile
    this.renderer.domElement.addEventListener('touchstart', (e) => {
      if (e.touches.length === 1) {
        onMouseDown(e.touches[0]);
      }
    });
    this.renderer.domElement.addEventListener('touchend', (e) => {
      if (e.changedTouches.length === 1) {
        onMouseUp(e.changedTouches[0]);
      }
    });
  }

  /**
   * Deterministic logic to translate a drag gesture to a Rubik's Cube turn.
   * Uses the clicked face normal N, clicked cubie position P, and drag displacement vector D.
   */
  determineMoveFromDrag(startCubie, normal, dragDisp) {
    // Normal indicates the face clicked:
    // normal.x = 1 (R), -1 (L)
    // normal.y = 1 (U), -1 (D)
    // normal.z = 1 (F), -1 (B)
    
    const nx = normal.x;
    const ny = normal.y;
    const nz = normal.z;
    
    // Displacement components
    const dx = dragDisp.x;
    const dy = dragDisp.y;
    const dz = dragDisp.z;
    
    let move = null;
    
    if (ny === 1) { // Up Face (+Y, Yellow)
      if (Math.abs(dx) > Math.abs(dz)) { // Dragged along X axis
        const z = startCubie.z;
        if (z === 1) move = dx > 0 ? "F'" : "F";
        else if (z === -1) move = dx > 0 ? "B" : "B'";
      } else { // Dragged along Z axis
        const x = startCubie.x;
        if (x === 1) move = dz > 0 ? "R'" : "R";
        else if (x === -1) move = dz > 0 ? "L" : "L'";
      }
    }
    
    else if (ny === -1) { // Down Face (-Y, White)
      if (Math.abs(dx) > Math.abs(dz)) {
        const z = startCubie.z;
        if (z === 1) move = dx > 0 ? "F" : "F'";
        else if (z === -1) move = dx > 0 ? "B'" : "B";
      } else {
        const x = startCubie.x;
        if (x === 1) move = dz > 0 ? "R" : "R'";
        else if (x === -1) move = dz > 0 ? "L'" : "L";
      }
    }
    
    else if (nz === 1) { // Front Face (+Z, Green)
      if (Math.abs(dx) > Math.abs(dy)) { // Dragged along X axis
        const y = startCubie.y;
        if (y === 1) move = dx > 0 ? "U'" : "U";
        else if (y === -1) move = dx > 0 ? "D" : "D'";
      } else { // Dragged along Y axis
        const x = startCubie.x;
        if (x === 1) move = dy > 0 ? "R" : "R'";
        else if (x === -1) move = dy > 0 ? "L'" : "L";
      }
    }
    
    else if (nz === -1) { // Back Face (-Z, Blue)
      if (Math.abs(dx) > Math.abs(dy)) {
        const y = startCubie.y;
        if (y === 1) move = dx > 0 ? "U" : "U'";
        else if (y === -1) move = dx > 0 ? "D'" : "D";
      } else {
        const x = startCubie.x;
        if (x === 1) move = dy > 0 ? "R'" : "R";
        else if (x === -1) move = dy > 0 ? "L" : "L'";
      }
    }
    
    else if (nx === 1) { // Right Face (+X, Red)
      if (Math.abs(dz) > Math.abs(dy)) { // Dragged along Z axis
        const y = startCubie.y;
        if (y === 1) move = dz > 0 ? "U" : "U'";
        else if (y === -1) move = dz > 0 ? "D'" : "D";
      } else { // Dragged along Y axis
        const z = startCubie.z;
        if (z === 1) move = dy > 0 ? "F'" : "F";
        else if (z === -1) move = dy > 0 ? "B" : "B'";
      }
    }
    
    else if (nx === -1) { // Left Face (-X, Orange)
      if (Math.abs(dz) > Math.abs(dy)) {
        const y = startCubie.y;
        if (y === 1) move = dz > 0 ? "U'" : "U";
        else if (y === -1) move = dz > 0 ? "D" : "D'";
      } else {
        const z = startCubie.z;
        if (z === 1) move = dy > 0 ? "F" : "F'";
        else if (z === -1) move = dy > 0 ? "B'" : "B";
      }
    }
    
    return move;
  }
}

// Export for browser
window.CubeRenderer = CubeRenderer;
