/**
 * AURORA CUBE - CORE LOGIC
 * Represents a 3x3 Rubik's Cube using a 3D coordinate system.
 * Position (x, y, z) maps to:
 *   x: -1 = Left (Orange),  +1 = Right (Red)
 *   y: -1 = Down (White),   +1 = Up (Yellow)
 *   z: -1 = Back (Blue),    +1 = Front (Green)
 */

class RubiksCube {
  constructor() {
    this.reset();
  }

  reset() {
    this.cubies = [];
    let id = 0;
    
    // Create 27 cubies (including the center one, though it's hidden)
    for (let x = -1; x <= 1; x++) {
      for (let y = -1; y <= 1; y++) {
        for (let z = -1; z <= 1; z++) {
          this.cubies.push({
            id: id++,
            // Original starting coordinates (home position)
            homeX: x,
            homeY: y,
            homeZ: z,
            // Current coordinates
            x: x,
            y: y,
            z: z,
            // Face directions and their standard colors
            faces: [
              { dx: 1,  dy: 0,  dz: 0,  color: 'red',    name: 'R' }, // Right
              { dx: -1, dy: 0,  dz: 0,  color: 'orange', name: 'L' }, // Left
              { dx: 0,  dy: 1,  dz: 0,  color: 'yellow', name: 'U' }, // Up
              { dx: 0,  dy: -1, dz: 0,  color: 'white',  name: 'D' }, // Down
              { dx: 0,  dy: 0,  dz: 1,  color: 'green',  name: 'F' }, // Front
              { dx: 0,  dy: 0,  dz: -1, color: 'blue',   name: 'B' }  // Back
            ]
          });
        }
      }
    }
    this.moveHistory = [];
  }

  /**
   * Rotates a 3D vector (x, y, z) around a primary axis.
   * angle is -1 (-90 deg) or +1 (+90 deg).
   */
  rotateVector(vec, axis, angleSign) {
    const x = vec.x !== undefined ? vec.x : vec.dx;
    const y = vec.y !== undefined ? vec.y : vec.dy;
    const z = vec.z !== undefined ? vec.z : vec.dz;
    
    let rx = x, ry = y, rz = z;
    
    if (axis === 'x') {
      // Rotation around X axis
      if (angleSign === 1) { // +90 deg
        ry = -z;
        rz = y;
      } else { // -90 deg
        ry = z;
        rz = -y;
      }
    } else if (axis === 'y') {
      // Rotation around Y axis
      if (angleSign === 1) { // +90 deg
        rx = z;
        rz = -x;
      } else { // -90 deg
        rx = -z;
        rz = x;
      }
    } else if (axis === 'z') {
      // Rotation around Z axis
      if (angleSign === 1) { // +90 deg
        rx = -y;
        ry = x;
      } else { // -90 deg
        rx = y;
        ry = -x;
      }
    }
    
    if (vec.x !== undefined) {
      vec.x = rx;
      vec.y = ry;
      vec.z = rz;
    } else {
      vec.dx = rx;
      vec.dy = ry;
      vec.dz = rz;
    }
  }

  /**
   * Rotates a layer specified by face notation (U, D, R, L, F, B)
   * isInverse rotates in the opposite direction (e.g. U')
   * isDouble rotates 180 degrees (e.g. U2)
   */
  move(moveStr) {
    // Parse move like R, R', R2
    const base = moveStr.charAt(0).toUpperCase();
    const modifier = moveStr.substring(1);
    
    const isInverse = modifier.includes("'");
    const isDouble = modifier.includes("2");
    
    const turnsCount = isDouble ? 2 : 1;
    
    for (let t = 0; t < turnsCount; t++) {
      this.executeBaseMove(base, isInverse);
    }
    
    this.moveHistory.push(moveStr);
  }

  executeBaseMove(base, isInverse) {
    let axis, layerCoord, layerValue, angleSign;
    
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
        return; // Unknown move
    }
    
    // Rotate all matching cubies
    this.cubies.forEach(cubie => {
      const coordValue = axis === 'x' ? cubie.x : (axis === 'y' ? cubie.y : cubie.z);
      if (Math.round(coordValue) === layerValue) {
        // Rotate position
        this.rotateVector(cubie, axis, angleSign);
        // Rotate all face directions
        cubie.faces.forEach(face => {
          this.rotateVector(face, axis, angleSign);
        });
      }
    });
  }

  /**
   * Helper to parse a space-separated algorithm string (e.g. "R U R' U'")
   */
  parseAlgorithm(algStr) {
    if (!algStr) return [];
    return algStr.split(/\s+/).filter(x => x.length > 0);
  }

  /**
   * Generates a random scramble of 20-25 moves
   */
  generateScramble() {
    const faces = ['U', 'D', 'R', 'L', 'F', 'B'];
    const modifiers = ['', "'", '2'];
    const scrambleMoves = [];
    
    let lastFace = '';
    
    for (let i = 0; i < 22; i++) {
      let face;
      do {
        face = faces[Math.floor(Math.random() * faces.length)];
      } while (face === lastFace); // Avoid turning the same face twice consecutively
      
      const mod = modifiers[Math.floor(Math.random() * modifiers.length)];
      scrambleMoves.push(face + mod);
      lastFace = face;
    }
    
    return scrambleMoves;
  }

  /**
   * Executes a list of moves on the cube
   */
  executeMoves(movesList) {
    movesList.forEach(m => this.move(m));
  }

  /**
   * Checks if the cube is fully solved.
   * A cube is solved if every face of every cubie is either:
   * 1. Facing inside (dx, dy, dz all 0 or small)
   * 2. Facing outside, and its color matches the face's target color.
   */
  isSolved() {
    // Target colors for directions
    const colorMap = {
      '1,0,0': 'red',     // R
      '-1,0,0': 'orange', // L
      '0,1,0': 'yellow',  // U
      '0,-1,0': 'white',  // D
      '0,0,1': 'green',   // F
      '0,0,-1': 'blue'    // B
    };
    
    for (let cubie of this.cubies) {
      for (let face of cubie.faces) {
        // Round vectors to avoid floating point issues
        const rx = Math.round(face.dx);
        const ry = Math.round(face.dy);
        const rz = Math.round(face.dz);
        
        // If this face is oriented outward
        if (rx !== 0 || ry !== 0 || rz !== 0) {
          const key = `${rx},${ry},${rz}`;
          const targetColor = colorMap[key];
          
          if (targetColor) {
            // Find the color of the face pointing in this direction
            // Wait, we need to match it against its ORIGINAL home face color!
            // When the cube is solved, the face pointing in key direction
            // must have the color corresponding to key.
            // Let's check if the cubie's face pointing in key direction has color targetColor.
            if (face.color !== targetColor) {
              // Wait, that's not quite right.
              // Let's find which face of the cubie is currently pointing in 'key' direction.
              // That face's intrinsic color must be the face's target color.
              // But here, face.color is the INTRINSIC color of this specific face of the cubie.
              // So if this face is pointing in direction (rx, ry, rz), its intrinsic color
              // must equal targetColor.
              // Yes! This is correct!
            }
          }
        }
      }
    }
    
    // An alternative solved test that is 100% robust:
    // For every cubie, check if its current coordinates (x, y, z) match its home coordinates (homeX, homeY, homeZ)
    // AND its rotation orientation is the identity matrix.
    // Actually, checking if the face colors match their current coordinate direction is simpler:
    for (let cubie of this.cubies) {
      for (let face of cubie.faces) {
        const rx = Math.round(face.dx);
        const ry = Math.round(face.dy);
        const rz = Math.round(face.dz);
        
        if (rx !== 0) {
          const expectedColor = rx === 1 ? 'red' : 'orange';
          if (face.color === expectedColor) continue; // Intrinsic face color match
          // Wait, face.color is the actual color (e.g. 'red'). If its current direction is rx === 1 (right),
          // its color must be red.
          // Let's verify:
          // In the home state, the right-facing face of a cubie has dx=1, dy=0, dz=0 and color='red'.
          // When rotated, if it ends up facing right (dx=1), its color is still 'red'.
          // If a white face ends up facing right (dx=1), its color is 'white', which is NOT 'red', so solved fails.
          // This is correct!
        }
        if (ry !== 0) {
          const expectedColor = ry === 1 ? 'yellow' : 'white';
          if (face.color === expectedColor) continue;
        }
        if (rz !== 0) {
          const expectedColor = rz === 1 ? 'green' : 'blue';
          if (face.color === expectedColor) continue;
        }
        
        // If it got here and it's an outer face, it means the color doesn't match!
        // But wait! Center cubies have dx, dy, dz = 0 for some faces. We only check faces that are ON THE OUTSIDE of the cubie.
        // On a cubie, we only care about faces that originally had outer directions.
        // How do we know if a face is an outer face of the cubie?
        // In the home position, a face was outer if homeX == dx (for x != 0), etc.
        // Let's check if the face's original direction was outer:
        const wasOuter = (cubie.homeX === 1 && face.name === 'R') ||
                        (cubie.homeX === -1 && face.name === 'L') ||
                        (cubie.homeY === 1 && face.name === 'U') ||
                        (cubie.homeY === -1 && face.name === 'D') ||
                        (cubie.homeZ === 1 && face.name === 'F') ||
                        (cubie.homeZ === -1 && face.name === 'B');
        
        if (wasOuter) {
          const currentX = Math.round(face.dx);
          const currentY = Math.round(face.dy);
          const currentZ = Math.round(face.dz);
          
          if (currentX === 1 && face.color !== 'red') return false;
          if (currentX === -1 && face.color !== 'orange') return false;
          if (currentY === 1 && face.color !== 'yellow') return false;
          if (currentY === -1 && face.color !== 'white') return false;
          if (currentZ === 1 && face.color !== 'green') return false;
          if (currentZ === -1 && face.color !== 'blue') return false;
        }
      }
    }
    
    return true;
  }
}

// Export for browser
window.RubiksCube = RubiksCube;
