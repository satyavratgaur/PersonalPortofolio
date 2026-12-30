# Project Plan: Arcade & Zen Garden Portfolio

## Overview
A gamified 3D portfolio experience where users can explore a Zen Garden and interact with "stalls" (projects) and a special "Arcade" area. The entry point is an Arcade machine where the user can play a car racing game before transitioning into the larger garden environment.

## Technical Stack
- **Framework:** React
- **3D Engine:** React Three Fiber (R3F)
- **Physics Engine:** @react-three/rapier (for collisions and interaction)
- **Modeling/Design:** Blender (Low-poly aesthetic)
- **Asset Format:** .GLB / .GLTF (with Draco compression)

## Architectural Design
We will use a **State-Managed Scene Manager** to handle the transitions between the Arcade and the Garden.

### 1. Scene Manager
- **State 1: ARCADE** -> Displays the Arcade Machine and the car game.
- **State 2: GARDEN** -> Displays the full Zen Garden environment.

### 2. Component Structure
- `ArcadeScene.js`: Houses the car game and the arcade machine assets.
- `GardenScene.js`: Houses the environment, paths, and interactable stalls.
- `InteractiveElements.js`: Shared components for Buttons, Substack Links, and Project descriptions.

## Progress (as of 2026-12-30)

**Not complete yet.** Phases 1 and 2 are done and live. Phases 3 and 4 are partly done.

| Phase | Status |
|---|---|
| 1. Arcade | Done, live at `/arcade` (PR #8) |
| 2. Zen garden | Done, live at `/garden` (PRs #9, #10, #11) |
| 3. Transition & interaction | Partly done |
| 4. Polish & optimization | Partly done |

### Still to do
1. **Link to the arcade and garden from the home page.** Nothing there points to either page, so visitors need to know the address.
2. **Walk out of the arcade into the garden.** They are still separate pages. The garden links to the arcade, but the arcade has no way into the garden.
3. **"Read more" on every stall.** Projects with a live link show only a shortened description; the full text opens only on projects without one.
4. **Substack reading pages.** Today there are only links out to Substack.
5. **Ambient garden sound.** Music plays only on the zen lawn and in Car Lanes.
6. **The real digital twin.** The chat works, but always answers "still being trained". Only `api/twin.js` needs to change.
7. **Falling cherry blossom petals.** Fireflies are in; petals are not.
8. **Test on a real phone.** Never measured. Open `/garden?debug` for frame rate, memory and draw calls.

### Built, waiting to merge
Both are drafts still based on `garden-zen-arcade-twin`, so point them at `master` first.
- **PR #12:** removes the Research Data Management project and spaces the other eight stalls evenly.
- **PR #13:** sit on the zen lawn from anywhere by the grass.

### Added beyond the original plan
- Playable Car Lanes cabinet inside the garden
- Zen lawn with four chants and music generated in the browser
- Digital twin pavilion (placeholder replies)
- Kickable soccer ball and goal
- Experience rocks with balloons, and a socials board
- Jump with Space

### Where the build differs from the plan
- No physics engine: collisions are simple circle checks, which avoids a download of about 2 MB.
- No Blender or `.glb` models: everything is low-poly shapes built in code.
- Load budget is now 5 seconds, not 10.

## Implementation Roadmap

### Phase 1: Arcade Isolation & Integration
- [x] Integrate the existing Car Game into a React Three Fiber `<Canvas>`.
- [x] Create the "Arcade Room" environment (low-poly walls, lighting).
- [x] Place the **Arcade Machine** model as a container for the car game.
- [x] Implement **Arcade-only** input controls (WASD, Space, etc.). _(plus tap and swipe on phones)_

### Phase 2: The Zen Garden Base
- [x] Build the basic garden layout (ground, pathing).
- [x] Implement **First-Person/Third-Person Locomotion** (Walking). _(third-person)_
- [x] Integrate a basic 3D "Person" or "Camera Rig" to navigate.
- [x] Add basic "Stalls" (Cube placeholders) that react to collisions. _(full pavilions, one per project)_

### Phase 3: Seamless Transition & Interaction
- [ ] Implement the **State Switch**: Transition from `ArcadeScene` to `GardenScene`. _(not started; the arcade only preloads the garden)_
- [ ] Add the **"Interactive Stalls"**: When a user approaches a stall, a UI overlay displays project details. _(partly: cards open, but linked projects have no "Read more")_
- [ ] Add **Substack integration**: Interactive pages for reading writings. _(partly: links only, no reading pages)_
- [ ] Add **Music/Sound Design**: Ambient garden sounds and game sound effects. _(partly: zen lawn and Car Lanes have sound, the garden itself has none)_

### Phase 4: Polish & Optimization
- [ ] **Performance Tuning:** Audit draw calls and texture sizes to ensure <10s load time. _(partly: first frame about 0.2 s and 60 fps on a laptop, local build; phones not measured)_
- [x] **Optimization:** Implement Frustum Culling and Low-Poly assets. _(low-poly shapes, repeated objects drawn as instances)_
- [ ] **Polishing:** Add particles (cherry blossoms/falling leaves), smooth transitions, and dynamic lighting. _(partly: fireflies are in; petals, the scene transition and dynamic lighting are not)_

## Performance Constraints
- **Target Load Time:** Under 5 seconds (was 10).
- **Framerate:** 60 FPS on standard laptop hardware.
- **Texture Limits:** Maximum 1024x1024 for non-essential items.
- **Geometry:** Prioritize low-poly modeling and Instanced Mesh for repeated objects (chairs, trees).
