/**
 * AURORA CUBE - TUTORIAL DATA
 * Contains structural steps for the Layer-by-Layer (LBL) method.
 * Each step specifies setup moves for the demonstration cube,
 * text instructions, and animated algorithms.
 */

const TutorialSteps = [
  {
    id: 1,
    title: "1. 底面白色十字 (White Cross)",
    difficulty: "入門難度",
    objective: "在底面（白色面）建立一個十字，且十字的四個側面邊塊顏色與相鄰側面中心塊一致。",
    setup: "R U2 D' F B' L2 R' U F2 B2 R L", // Scrambled to focus on cross
    instructions: `
      <ol>
        <li>將<b>黃色中心塊</b>朝上，<b>白色中心塊</b>朝下。</li>
        <li>尋找含有白色的邊塊（邊塊只有兩種顏色）。</li>
        <li><b>第一步：小黃花（小雛菊）</b>。將四個白色邊塊先移動到黃色中心塊周圍。這一步完全憑直覺，如果白色塊在底層，轉動側面 180 度即可將其移至頂面。</li>
        <li><b>第二步：對齊下放</b>。轉動頂層（U），使一個白色邊塊的側面顏色與它所對齊的側面中心塊一致（例如：綠色邊塊對齊綠色中心）。</li>
        <li>將該面旋轉 180 度（例如轉動前方 <b>F2</b>），把白色貼紙送到最底層。</li>
        <li>對剩餘的三個白色邊塊重複此對齊與下放動作，底部的<b>白色十字</b>便大功告成！</li>
      </ol>
    `,
    algorithms: [
      {
        name: "邊塊對齊下放",
        formula: "F2",
        desc: "轉動前面兩次，將對齊好的白色邊塊下放到白色底面。"
      }
    ]
  },
  {
    id: 2,
    title: "2. 底角歸位 - 第一層 (White Corners)",
    difficulty: "入門難度",
    objective: "將底層的四個白色角塊放入正確位置，完成整個白色底面，並讓第一層側面呈現小「T」字形。",
    setup: "R U R' U' L' U' L U F' U' F U", // Cross is solved, corners are out
    instructions: `
      <ol>
        <li>將已完成的白色十字置於<b>底面</b>（朝下）。</li>
        <li>在<b>頂層（黃色面）</b>尋找含有白色貼紙的角塊（角塊有三種顏色）。</li>
        <li>旋轉頂層，將該角塊移到它應該去的目標槽位的<b>正上方</b>（觀察角塊除白色外的另外兩種顏色，對應側面兩個中心塊）。</li>
        <li>根據白色貼紙的朝向套用右手或左手公式：
          <ul>
            <li><b>白色朝右：</b> 做右手公式 <b>R U R' U'</b> 1 次。</li>
            <li><b>白色朝左：</b> 做左手公式 <b>L' U' L U</b> 1 次。</li>
            <li><b>白色朝上：</b> 做右手公式 3 次將其翻轉定位。</li>
          </ul>
        </li>
        <li>如果白色角塊卡在底層但位置/方向不對，先對它做一次右手公式將其「換」到頂層，再重複上述步驟。</li>
      </ol>
    `,
    algorithms: [
      {
        name: "右手基本手法 (Sexy Move)",
        formula: "R U R' U'",
        desc: "最經典的四步轉動，用來將右上方角塊插入右下方槽位。"
      },
      {
        name: "左手基本手法 (Left Sexy Move)",
        formula: "L' U' L U",
        desc: "右手公式的鏡像，用來將左上方角塊插入左下方槽位。"
      }
    ]
  },
  {
    id: 3,
    title: "3. 中層邊塊 - 第二層 (Middle Layer)",
    difficulty: "中等難度",
    objective: "將中層的四個邊塊放入正確位置，完成整個魔術方塊的前兩層（F2L）。",
    setup: "U R U R' U' F' U' F U' L' U' L U F U F'", // First layer solved, middle layer scrambled
    instructions: `
      <ol>
        <li>在<b>頂層（黃色面）</b>尋找一個<b>不含黃色</b>的邊塊。</li>
        <li>旋轉頂層，使該邊塊的側面顏色與其側面中心塊對齊，形成一條同色的垂直線。</li>
        <li>判斷該邊塊應該要移入<b>右側中層</b>還是<b>左側中層</b>：
          <ul>
            <li><b>移入右側中層：</b> 
              <br>先將邊塊「往左躲」<b>U</b>，然後做一次<b>右手公式</b>，接著將魔術方塊向左轉 90 度（右面變正面），最後做一次<b>左手公式</b>。
            </li>
            <li><b>移入左側中層：</b>
              <br>先將邊塊「往右躲」<b>U'</b>，然後做一次<b>左手公式</b>，接著將魔術方塊向右轉 90 度（左面變正面），最後做一次<b>右手公式</b>。
            </li>
          </ul>
        </li>
        <li>若目標邊塊卡在中層但方向相反，先隨意放入一個頂層黃色邊塊將其「擠」出至頂層，再重新對齊放入。</li>
      </ol>
    `,
    algorithms: [
      {
        name: "插入右側 (Insert Right)",
        formula: "U R U R' U' F' U' F",
        desc: "往左避開，右手公式，轉向，左手公式。將頂面邊塊完美放入右側中層。"
      },
      {
        name: "插入左側 (Insert Left)",
        formula: "U' L' U' L U F U F'",
        desc: "往右避開，左手公式，轉向，右手公式。將頂面邊塊完美放入左側中層。"
      }
    ]
  },
  {
    id: 4,
    title: "4. 頂面黃色十字 (Yellow Cross)",
    difficulty: "中等難度",
    objective: "在頂面（黃色面）拼出一個黃色十字，同時不破壞已做好的前兩層。",
    setup: "R U R' U' R' F R2 U' R' U' R U R' F' F R U R' U' F' F R U R' U' F'", // F2L solved, top is Line
    instructions: `
      <ol>
        <li>觀察頂面黃色貼紙的形狀（忽略角塊，只看中心與四個邊塊）：
          <ul>
            <li><b>點 (Dot)：</b> 只有中心一塊黃色。</li>
            <li><b>L形 (L-shape)：</b> 呈拐角 L 形（放置在<b>左上角</b>，即 9 點鐘與 12 點鐘方向）。</li>
            <li><b>線 (Line)：</b> 水平橫線（放置呈<b>水平橫向</b>，即 9 點鐘與 3 點鐘方向）。</li>
          </ul>
        </li>
        <li>套用核心公式 <b>F (R U R' U') F'</b>：
          <ul>
            <li>如果是<b>點</b>：做一次公式會變成<b>L形</b>。</li>
            <li>如果是<b>L形</b>（擺在左上角）：做一次公式會變成<b>線</b>。</li>
            <li>如果是<b>線</b>（擺成水平）：做一次公式即完成<b>黃色十字</b>！</li>
          </ul>
        </li>
      </ol>
    `,
    algorithms: [
      {
        name: "黃十字翻色公式",
        formula: "F R U R' U' F'",
        desc: "順時針轉前面，做一遍右手基本公式，再逆時針轉回前面。重覆此法直到頂面出現十字。"
      }
    ]
  },
  {
    id: 5,
    title: "5. 頂面顏色翻轉 - OLL (Yellow Face)",
    difficulty: "中等難度",
    objective: "將頂層的四個角塊全部翻轉成黃色朝上，使整個頂面完全變為黃色。",
    setup: "F R U R' U' F' R U2 R' U' R U' R'", // F2L + Cross solved, corners not
    instructions: `
      <ol>
        <li>觀察頂面已是黃色的角塊數量，目標是做出並利用<b>「小魚」</b>圖案：
          <ul>
            <li><b>只有一個黃色角塊朝上（小魚）：</b> 轉動頂層，將那顆黃色角置於<b>左下角</b>（像一隻魚頭朝向左下方的魚）。</li>
            <li><b>有零個或兩個黃色角塊朝上：</b> 隨意擺放魔方，做一次<b>小魚一公式</b>，頂面就會變成「小魚」狀態，然後再將魚頭對齊左下角。</li>
          </ul>
        </li>
        <li>魚頭對齊左下角後，觀察<b>右前方角塊</b>的朝向，套用對應的公式：
          <ul>
            <li>若該角塊正面是黃色：套用 <b>小魚一 (Sune)</b>。</li>
            <li>若該角塊右面是黃色（正面不是）：套用 <b>小魚二 (Anti-Sune)</b>（或將魚頭擺在右上方做小魚二）。</li>
          </ul>
        </li>
      </ol>
    `,
    algorithms: [
      {
        name: "小魚一公式 (Sune)",
        formula: "R U R' U R U2 R'",
        desc: "右手順時針小魚公式。常用於頂面翻色。"
      },
      {
        name: "小魚二公式 (Anti-Sune)",
        formula: "R U2 R' U' R U' R'",
        desc: "小魚一的反向公式。同樣用於翻色。"
      }
    ]
  },
  {
    id: 6,
    title: "6. 頂角位置歸位 - PLL Corners",
    difficulty: "較難難度",
    objective: "調整頂層四個角塊的位置，使它們側面的顏色與各側面中心塊完美對齊。",
    setup: "R U R' U' R' F R2 U' R' U' R U R' F'", // Solved except corner swap (T-perm setup)
    instructions: `
      <ol>
        <li>尋找頂層側面是否有<b>「眼睛」</b>（「眼睛」是指同一個側面中，兩個角塊側面貼紙顏色相同，中間夾著一個別的顏色邊塊）。</li>
        <li><b>情況一：有「眼睛」</b>
          <br>旋轉頂層將眼睛對齊所屬側面顏色，然後把魔術方塊拿在手上，使眼睛朝向<b>左側 (Left)</b>，套用<b>換角公式（T排列）</b>。
        </li>
        <li><b>情況二：沒有「眼睛」</b>
          <br>直接套用一次<b>換角公式</b>。做完後頂層側面一定會出現一組「眼睛」，此時將其對齊並放在<b>左側</b>，再做一次公式即可！
        </li>
      </ol>
    `,
    algorithms: [
      {
        name: "換角公式 (T-Permutation)",
        formula: "R U R' U' R' F R2 U' R' U' R U R' F'",
        desc: "非常重要的公式，能將頂層右側的兩個角塊對調，而保持其餘部分不變。"
      }
    ]
  },
  {
    id: 7,
    title: "7. 頂邊位置歸位 - 復原 (PLL Edges)",
    difficulty: "較難難度",
    objective: "調整最後四個頂層邊塊的位置，大功告成，完全復原魔術方塊！",
    setup: "M2 U M U2 M' U M2", // Completed except 3 edges are cycled
    instructions: `
      <ol>
        <li>觀察四個邊塊的位置，通常會有一面已經完全復原（四個塊同色）。</li>
        <li><b>情況一：有一面已完全復原</b>
          <br>旋轉頂層對齊側面，將完全復原的那一面放在<b>後方 (Back)</b> 朝向對面。
          <br>觀察其餘三面未復原邊塊的移動方向：
          <ul>
            <li>如果要把右側邊塊移到前面（逆時針三循環）：做 <b>Ua排列</b> 公式。</li>
            <li>如果要把左側邊塊移到前面（順時針三循環）：做 <b>Ub排列</b> 公式。</li>
          </ul>
        </li>
        <li><b>情況二：四面邊塊都沒好</b>
          <br>隨意套用一次 <b>Ua排列</b>，做完後必定會有一面完全復原。將該面轉到<b>後方</b>，再次套用對應公式即可！
        </li>
      </ol>
    `,
    algorithms: [
      {
        name: "頂邊三循環公式一 (Ua-Perm)",
        formula: "R U' R U R U R U' R' U' R2",
        desc: "逆時針交換前、右、左三個邊塊的位置。"
      },
      {
        name: "頂邊三循環公式二 (Ub-Perm)",
        formula: "R2 U R U R' U' R' U' R' U R'",
        desc: "順時針交換前、右、左三個邊塊的位置。"
      }
    ]
  }
];

// Export to window
window.TutorialSteps = TutorialSteps;
