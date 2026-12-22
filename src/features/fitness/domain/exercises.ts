import { stableId } from '../../../lib/stableId';
import type { StressTag } from './limitations';
import type { Equipment, Level } from './types';

export type Pattern =
  | 'squat' | 'lunge' | 'hinge' | 'bridge' | 'push_h' | 'push_v' | 'pull_h' | 'pull_v'
  | 'biceps' | 'triceps' | 'delts' | 'rear' | 'calf' | 'core' | 'cardio' | 'mobility';

export interface Exercise {
  id: string;
  slug: string;
  name: string;
  pattern: Pattern;
  muscles: string[];
  /** Everything listed is required. Empty = no equipment. */
  needs: Equipment[];
  level: Level;
  /** What it stresses. Tagged generously: when unsure, the tag is there. */
  stress: StressTag[];
  timed: boolean;
  range: [number, number]; // reps, or seconds when timed
  /** Done one side at a time. */
  perSide: boolean;
  /** Uses a weight you choose. */
  loaded: boolean;
  /** Needs room to travel or jump. */
  roomy: boolean;
  /** Harder version. Followed backwards, it is also the easier one. */
  next?: string;
  /** Training step (0 to 8, see adapt.ts) from which this is planned. Default: the start of its level. */
  from?: number;
  /** Dumbbells held at the same time. 0 = none. */
  hands: 0 | 1 | 2;
  /** Done lying, kneeling or with hands on the floor, so you must get down and up again. */
  floor: boolean;
  steps: string[];
}

type Extra = Partial<Pick<Exercise, 'timed' | 'range' | 'perSide' | 'roomy' | 'next' | 'level' | 'from'>>;
const WEIGHTS: Equipment[] = ['dumbbells', 'barbell', 'kettlebell', 'cable', 'machines'];

const ONE_DUMBBELL = new Set(['goblet_squat', 'dumbbell_chair_squat', 'dumbbell_row', 'dumbbell_pullover', 'dumbbell_glute_bridge']);
const ON_FLOOR = new Set([
  'glute_bridge', 'single_leg_bridge', 'dumbbell_glute_bridge', 'barbell_glute_bridge', 'dumbbell_floor_press', 'push_up', 'feet_up_push_up', 'close_push_up', 'pike_push_up',
  'prone_y_raise', 'reverse_snow_angel', 'dumbbell_pullover', 'dumbbell_triceps_extension', 'plank', 'dead_bug', 'heel_taps', 'bird_dog', 'side_plank', 'crunch',
  'cat_cow', 'hip_flexor_stretch', 'hamstring_stretch', 'deep_breathing',
]);

function ex(slug: string, name: string, pattern: Pattern, muscles: string, needs: Equipment[], stress: StressTag[], steps: string[], extra: Extra = {}): Exercise {
  return {
    id: stableId('exercise', slug), slug, name, pattern, muscles: muscles.split(' '), needs, stress, steps,
    level: 'beginner', timed: false, range: [8, 15], perSide: false, roomy: false,
    loaded: needs.some((n) => WEIGHTS.includes(n)),
    hands: !needs.includes('dumbbells') ? 0 : ONE_DUMBBELL.has(slug) ? 1 : 2,
    floor: ON_FLOOR.has(slug),
    ...extra,
  };
}

/** Curated library. Order within a pattern is the order of preference. */
export const EXERCISES: Exercise[] = [
  // squat
  ex('dumbbell_chair_squat', 'Dumbbell squat to a chair', 'squat', 'quads glutes', ['dumbbells'], ['knee', 'hip', 'lower_back', 'wrist', 'elbow'], ['Put a sturdy chair against a wall.', 'Hold one dumbbell upright against your chest.', 'Sit back until you lightly touch the seat.', 'Stand up without rocking.'], { range: [8, 12], next: 'goblet_squat' }),
  ex('goblet_squat', 'Goblet squat', 'squat', 'quads glutes', ['dumbbells'], ['knee', 'hip', 'ankle', 'lower_back', 'wrist', 'elbow'], ['Hold one dumbbell upright against your chest.', 'Sit down between your hips, chest up, heels flat.', 'Go as low as you can without rounding your back.', 'Push the floor away to stand.'], { range: [8, 12] }),
  ex('barbell_back_squat', 'Barbell back squat', 'squat', 'quads glutes', ['barbell', 'rack'], ['knee', 'hip', 'ankle', 'lower_back', 'neck', 'shoulder', 'wrist', 'high_exertion'], ['Set the rack safeties before you load the bar.', 'Rest the bar on your upper back, not your neck.', 'Brace, then sit down and back with heels flat.', 'Drive up at the same angle you went down.'], { level: 'intermediate', from: 4, range: [5, 12] }),
  ex('leg_press', 'Leg press', 'squat', 'quads glutes', ['machines'], ['knee', 'hip', 'lower_back'], ['Place your feet shoulder-width on the plate.', 'Lower until your knees reach about 90 degrees.', 'Keep your lower back against the pad.', 'Press up without locking your knees hard.']),
  ex('bodyweight_squat', 'Bodyweight squat', 'squat', 'quads glutes', [], ['knee', 'hip', 'ankle'], ['Stand with feet shoulder-width, toes slightly out.', 'Sit down and back, arms forward for balance.', 'Keep your heels on the floor.', 'Stand tall and squeeze your glutes.'], { range: [10, 20], next: 'tempo_squat' }),
  ex('tempo_squat', 'Slow-tempo squat', 'squat', 'quads glutes', [], ['knee', 'hip', 'ankle'], ['Take four seconds to lower.', 'Pause for one second at the bottom.', 'Stand up at normal speed.', 'Keep tension the whole set.'], { level: 'intermediate' }),
  ex('chair_squat', 'Sit-to-stand from a chair', 'squat', 'quads glutes', [], ['knee', 'hip'], ['Use a sturdy chair against a wall.', 'Sit back until you lightly touch the seat.', 'Stand up without using your hands.'], { next: 'bodyweight_squat' }),
  ex('high_chair_squat', 'Sit-to-stand from a high seat', 'squat', 'quads glutes', [], ['knee', 'hip'], ['Raise the seat with a firm cushion, or use a higher chair against a wall.', 'Lean forward and stand up, pushing on your thighs if you need to.', 'Sit down slowly.'], { range: [8, 12], next: 'chair_squat' }),
  ex('wall_sit', 'Wall sit', 'squat', 'quads', [], ['knee', 'hip'], ['Lean your back flat on a wall.', 'Slide down to a comfortable angle.', 'Hold and keep breathing.'], { timed: true, range: [20, 45] }),
  ex('leg_extension', 'Leg extension', 'squat', 'quads', ['machines'], ['knee'], ['Line your knees up with the machine pivot.', 'Straighten your legs smoothly.', 'Pause, then lower slowly.'], { range: [10, 15] }),
  // lunge
  ex('dumbbell_reverse_lunge', 'Dumbbell reverse lunge', 'lunge', 'quads glutes', ['dumbbells'], ['knee', 'hip', 'ankle', 'lower_back', 'wrist'], ['Hold dumbbells at your sides.', 'Step back and lower the back knee towards the floor.', 'Push through the front heel to return.'], { perSide: true, from: 3, range: [8, 12] }),
  ex('bulgarian_split_squat', 'Bulgarian split squat', 'lunge', 'quads glutes', ['dumbbells', 'bench'], ['knee', 'hip', 'ankle', 'lower_back', 'wrist'], ['Rest your back foot on the bench.', 'Lower straight down over the front foot.', 'Keep your front heel planted.', 'Drive up through the front leg.'], { perSide: true, level: 'intermediate', from: 4, range: [6, 12] }),
  ex('low_step_up', 'Low step-up with hand support', 'lunge', 'quads glutes', [], ['knee', 'hip', 'ankle'], ['Use a low, stable step and hold a rail or wall.', 'Put your whole foot on the step.', 'Stand up with the top leg, then lower slowly.', 'Finish one side, then switch.'], { perSide: true, range: [6, 12], next: 'supported_split_squat' }),
  ex('supported_split_squat', 'Split squat holding a support', 'lunge', 'quads glutes', [], ['knee', 'hip', 'ankle'], ['Hold a counter or chair back beside you.', 'Take a long stance and lower straight down.', 'Go only as low as feels steady.', 'Rise, finish the side, then switch.'], { perSide: true, range: [6, 12], next: 'split_squat' }),
  ex('reverse_lunge', 'Reverse lunge', 'lunge', 'quads glutes', [], ['knee', 'hip', 'ankle'], ['Stand tall, then step one foot back.', 'Lower under control.', 'Push through the front heel to stand.'], { perSide: true }),
  ex('split_squat', 'Split squat', 'lunge', 'quads glutes', [], ['knee', 'hip', 'ankle'], ['Take a long stance, one foot forward.', 'Lower straight down.', 'Rise without moving your feet.'], { perSide: true, next: 'reverse_lunge' }),
  ex('step_up', 'Step-up', 'lunge', 'quads glutes', [], ['knee', 'hip', 'ankle'], ['Use a low, stable step.', 'Put your whole foot on it.', 'Stand up using the top leg, then lower slowly.'], { perSide: true, from: 2 }),
  // hinge
  ex('dumbbell_rdl', 'Dumbbell Romanian deadlift', 'hinge', 'hamstrings glutes', ['dumbbells'], ['lower_back', 'hip', 'wrist'], ['Hold dumbbells in front of your thighs.', 'Push your hips back with soft knees.', 'Keep your back flat and the weights close to your legs.', 'Stand by driving your hips forward.'], { range: [8, 12] }),
  ex('barbell_rdl', 'Barbell Romanian deadlift', 'hinge', 'hamstrings glutes', ['barbell'], ['lower_back', 'hip', 'wrist', 'high_exertion'], ['Start standing with the bar at your thighs.', 'Push your hips back, bar close to your legs.', 'Stop when your hamstrings are tight.', 'Drive your hips forward to stand.'], { level: 'intermediate', from: 2, range: [5, 12] }),
  ex('kettlebell_deadlift', 'Kettlebell deadlift', 'hinge', 'hamstrings glutes', ['kettlebell'], ['lower_back', 'hip', 'knee', 'wrist'], ['Stand with the kettlebell between your feet.', 'Hinge at the hips and grip the handle.', 'Brace and stand up tall.', 'Lower it the same way.'], { range: [8, 12] }),
  ex('leg_curl', 'Leg curl', 'hinge', 'hamstrings', ['machines'], ['knee'], ['Line your knees up with the pivot.', 'Curl smoothly towards you.', 'Lower slowly.'], { range: [10, 15] }),
  ex('band_pull_through', 'Band pull-through', 'hinge', 'glutes hamstrings', ['bands'], ['lower_back', 'hip'], ['Anchor the band low behind you.', 'Hinge back, then drive your hips forward.', 'Squeeze your glutes at the top.'], { range: [12, 20] }),
  // hip lifts: hips without much bending at the knee or back
  ex('barbell_glute_bridge', 'Padded barbell glute bridge', 'bridge', 'glutes hamstrings', ['barbell'], ['hip', 'wrist'], ['Lie on your back with the padded bar across your hips.', 'Hold the bar steady with both hands.', 'Lift your hips, pause, then lower slowly.'], { range: [8, 12] }),
  ex('dumbbell_glute_bridge', 'Dumbbell glute bridge', 'bridge', 'glutes hamstrings', ['dumbbells'], ['hip', 'wrist'], ['Lie on your back and rest one dumbbell across your hips.', 'Hold it steady with both hands.', 'Lift your hips, pause, then lower slowly.'], { range: [8, 15] }),
  ex('glute_bridge', 'Glute bridge', 'bridge', 'glutes hamstrings', [], ['hip'], ['Lie on your back, knees bent.', 'Press through your heels and lift your hips.', 'Pause at the top, then lower slowly.'], { range: [10, 20], next: 'single_leg_bridge' }),
  ex('single_leg_bridge', 'Single-leg glute bridge', 'bridge', 'glutes hamstrings', [], ['hip', 'lower_back'], ['Set up as for a glute bridge.', 'Extend one leg.', 'Lift with the other, hips level.'], { perSide: true, level: 'intermediate' }),
  ex('standing_hip_extension', 'Standing leg lift to the back', 'bridge', 'glutes hamstrings', [], ['hip', 'ankle'], ['Hold a counter and stand tall.', 'Lift one straight leg behind you without leaning.', 'Lower slowly, finish the side, then switch.'], { perSide: true, range: [10, 15] }),
  ex('hip_hinge_drill', 'Hip hinge practice', 'bridge', 'hamstrings glutes', [], ['lower_back', 'hip'], ['Stand a short step in front of a wall.', 'Push your hips back until they touch it, back flat.', 'Stand tall again.'], { range: [8, 15] }),
  // horizontal push
  ex('dumbbell_bench_press', 'Dumbbell bench press', 'push_h', 'chest triceps', ['dumbbells', 'bench'], ['shoulder', 'elbow', 'wrist'], ['Lie back with feet flat.', 'Lower the weights to chest level, elbows about 45 degrees out.', 'Press up until your arms are straight.'], { range: [6, 12] }),
  ex('barbell_bench_press', 'Barbell bench press', 'push_h', 'chest triceps', ['barbell', 'bench', 'rack'], ['shoulder', 'elbow', 'wrist', 'high_exertion'], ['Set safeties or use a spotter.', 'Grip just wider than your shoulders.', 'Lower to mid-chest under control.', 'Press back up.'], { level: 'intermediate', from: 4, range: [5, 12] }),
  ex('machine_chest_press', 'Machine chest press', 'push_h', 'chest triceps', ['machines'], ['shoulder', 'elbow', 'wrist'], ['Set the seat so the handles are at mid-chest.', 'Press forward smoothly.', 'Return slowly.']),
  ex('dumbbell_floor_press', 'Dumbbell floor press', 'push_h', 'chest triceps', ['dumbbells'], ['shoulder', 'elbow', 'wrist'], ['Lie on the floor, knees bent.', 'Lower until your upper arms touch the floor.', 'Press up.'], { range: [8, 12] }),
  ex('push_up', 'Push-up', 'push_h', 'chest triceps', [], ['shoulder', 'elbow', 'wrist'], ['Hands just wider than your shoulders.', 'Keep a straight line from head to heels.', 'Lower your chest close to the floor.', 'Push back up.'], { level: 'intermediate', range: [6, 20], next: 'feet_up_push_up' }),
  ex('incline_push_up', 'Incline push-up', 'push_h', 'chest triceps', [], ['shoulder', 'elbow', 'wrist'], ['Put your hands on a sturdy table or counter.', 'Lower your chest to the edge.', 'Push back, body straight.'], { next: 'push_up' }),
  ex('wall_push_up', 'Wall push-up', 'push_h', 'chest triceps', [], ['shoulder', 'elbow', 'wrist'], ['Stand an arm’s length from a wall.', 'Bend your elbows to bring your chest in.', 'Push away.'], { range: [10, 20], next: 'incline_push_up' }),
  ex('feet_up_push_up', 'Feet-elevated push-up', 'push_h', 'chest triceps', [], ['shoulder', 'elbow', 'wrist', 'neck', 'high_exertion'], ['Put your feet on a low, stable step.', 'Lower with a straight body.', 'Push back up.'], { level: 'advanced', range: [6, 15] }),
  ex('band_chest_press', 'Band chest press', 'push_h', 'chest triceps', ['bands'], ['shoulder', 'elbow', 'wrist'], ['Anchor the band behind you at chest height.', 'Press forward.', 'Return slowly.'], { range: [10, 20] }),
  // vertical push
  ex('seated_dumbbell_press', 'Seated dumbbell shoulder press', 'push_v', 'shoulders triceps', ['dumbbells'], ['shoulder', 'overhead', 'elbow', 'wrist', 'neck'], ['Sit on a sturdy chair with your back supported.', 'Start with the weights at shoulder height.', 'Press up without arching your back.', 'Lower slowly.'], { range: [8, 12], next: 'dumbbell_shoulder_press' }),
  ex('dumbbell_shoulder_press', 'Dumbbell shoulder press', 'push_v', 'shoulders triceps', ['dumbbells'], ['shoulder', 'overhead', 'elbow', 'wrist', 'neck', 'lower_back'], ['Start with the weights at shoulder height.', 'Brace so your back does not arch.', 'Press overhead.', 'Lower to your shoulders.'], { range: [6, 12] }),
  ex('machine_shoulder_press', 'Machine shoulder press', 'push_v', 'shoulders triceps', ['machines'], ['shoulder', 'overhead', 'elbow', 'wrist', 'neck'], ['Set the handles at shoulder height.', 'Press up smoothly.', 'Lower slowly.'], { range: [8, 12] }),
  ex('band_shoulder_press', 'Band shoulder press', 'push_v', 'shoulders triceps', ['bands'], ['shoulder', 'overhead', 'elbow', 'wrist', 'neck'], ['Stand on the band.', 'Press the handles overhead.', 'Lower slowly.'], { range: [10, 20] }),
  ex('pike_push_up', 'Pike push-up', 'push_v', 'shoulders triceps', [], ['shoulder', 'overhead', 'elbow', 'wrist', 'neck', 'high_exertion'], ['Make an upside-down V with your hips high.', 'Lower the top of your head towards the floor.', 'Push back up.'], { level: 'intermediate', range: [5, 12] }),
  // horizontal pull
  ex('dumbbell_row', 'One-arm dumbbell row', 'pull_h', 'back biceps', ['dumbbells'], ['shoulder', 'elbow', 'wrist', 'lower_back'], ['Support one hand on a stable surface.', 'Keep your back flat.', 'Pull the weight to your hip.', 'Lower fully.'], { perSide: true, range: [8, 12] }),
  ex('seated_cable_row', 'Seated cable row', 'pull_h', 'back biceps', ['cable'], ['shoulder', 'elbow', 'wrist', 'lower_back'], ['Sit tall with soft knees.', 'Pull the handle to your stomach.', 'Squeeze your shoulder blades, then return slowly.'], { range: [8, 12] }),
  ex('chest_supported_row', 'Chest-supported dumbbell row', 'pull_h', 'back biceps', ['dumbbells', 'bench'], ['shoulder', 'elbow', 'wrist', 'neck'], ['Lie chest-down on an incline bench.', 'Row both weights to your sides.', 'Lower slowly.'], { range: [8, 12] }),
  ex('barbell_row', 'Barbell row', 'pull_h', 'back biceps', ['barbell'], ['shoulder', 'elbow', 'wrist', 'lower_back', 'hip'], ['Hold the bar in front of your thighs.', 'Push your hips back with a flat back.', 'Pull the bar to your stomach.', 'Lower it slowly without moving your back.'], { from: 1, range: [8, 12] }),
  ex('band_row', 'Band row', 'pull_h', 'back biceps', ['bands'], ['shoulder', 'elbow', 'wrist'], ['Anchor the band at chest height.', 'Pull your elbows back.', 'Squeeze, then return slowly.'], { range: [10, 20] }),
  ex('prone_y_raise', 'Lying Y raise', 'pull_h', 'back shoulders', [], ['shoulder', 'overhead', 'neck', 'lower_back'], ['Lie face down, arms in a Y.', 'Lift your arms a little, thumbs up.', 'Pause, then lower.']),
  ex('reverse_snow_angel', 'Reverse snow angel', 'pull_h', 'back shoulders', [], ['shoulder', 'neck', 'lower_back'], ['Lie face down with arms at your sides.', 'Lift your chest slightly.', 'Sweep your arms out and back.']),
  // vertical pull
  ex('lat_pulldown', 'Lat pulldown', 'pull_v', 'back biceps', ['cable'], ['shoulder', 'overhead', 'elbow', 'wrist'], ['Grip just wider than your shoulders.', 'Pull the bar to your upper chest.', 'Return with control.'], { range: [8, 12] }),
  ex('dumbbell_pullover', 'Dumbbell pullover on the floor', 'pull_v', 'back chest', ['dumbbells'], ['shoulder', 'overhead', 'elbow', 'wrist'], ['Lie on your back and hold one dumbbell above your chest.', 'Lower it behind your head with soft elbows.', 'Stop before your back arches, then pull it back up.'], { range: [8, 12] }),
  ex('band_lat_pulldown', 'Band lat pulldown', 'pull_v', 'back biceps', ['bands'], ['shoulder', 'overhead', 'elbow', 'wrist'], ['Anchor the band high.', 'Pull your elbows down to your sides.', 'Return slowly.'], { range: [10, 20] }),
  ex('pull_up', 'Pull-up', 'pull_v', 'back biceps', ['pullup_bar'], ['shoulder', 'overhead', 'elbow', 'wrist', 'high_exertion'], ['Hang with hands wider than your shoulders.', 'Pull until your chin passes the bar.', 'Lower all the way.'], { level: 'intermediate', range: [3, 12] }),
  ex('dead_hang', 'Dead hang', 'pull_v', 'back grip', ['pullup_bar'], ['shoulder', 'overhead', 'elbow', 'wrist'], ['Hold the bar with straight arms.', 'Keep your shoulders gently engaged.', 'Hold and breathe.'], { timed: true, range: [15, 40], next: 'pull_up' }),
  // arms and shoulders
  ex('dumbbell_curl', 'Dumbbell curl', 'biceps', 'biceps', ['dumbbells'], ['elbow', 'wrist'], ['Stand tall, elbows at your sides.', 'Curl without swinging.', 'Lower slowly.']),
  ex('barbell_curl', 'Barbell curl', 'biceps', 'biceps', ['barbell'], ['elbow', 'wrist'], ['Stand tall with the bar at your thighs.', 'Curl without swinging or leaning back.', 'Lower slowly.'], { range: [8, 15] }),
  ex('cable_curl', 'Cable curl', 'biceps', 'biceps', ['cable'], ['elbow', 'wrist'], ['Keep your elbows still.', 'Curl to your shoulders.', 'Lower slowly.'], { range: [10, 15] }),
  ex('band_curl', 'Band curl', 'biceps', 'biceps', ['bands'], ['elbow', 'wrist'], ['Stand on the band.', 'Curl with still elbows.', 'Lower slowly.'], { range: [12, 20] }),
  ex('cable_pushdown', 'Cable triceps pushdown', 'triceps', 'triceps', ['cable'], ['elbow', 'wrist'], ['Pin your elbows to your sides.', 'Push down until your arms are straight.', 'Return slowly.'], { range: [10, 15] }),
  ex('dumbbell_triceps_extension', 'Lying dumbbell triceps extension', 'triceps', 'triceps', ['dumbbells'], ['elbow', 'wrist', 'shoulder'], ['Lie on your back, arms up.', 'Bend only at the elbows.', 'Straighten your arms.'], { range: [10, 15] }),
  ex('band_pushdown', 'Band triceps pushdown', 'triceps', 'triceps', ['bands'], ['elbow', 'wrist'], ['Anchor the band high.', 'Push down with still elbows.', 'Return slowly.'], { range: [12, 20] }),
  ex('close_push_up', 'Close-hand push-up', 'triceps', 'triceps chest', [], ['shoulder', 'elbow', 'wrist'], ['Hands under your shoulders.', 'Keep your elbows close to your ribs.', 'Lower and push up. Use a table edge to make it easier.'], { level: 'intermediate', range: [6, 15] }),
  ex('lateral_raise', 'Dumbbell lateral raise', 'delts', 'shoulders', ['dumbbells'], ['shoulder', 'elbow', 'wrist', 'neck'], ['Use light weights.', 'Raise your arms out to shoulder height.', 'Lower slowly.'], { range: [10, 15] }),
  ex('band_lateral_raise', 'Band lateral raise', 'delts', 'shoulders', ['bands'], ['shoulder', 'elbow', 'wrist', 'neck'], ['Stand on the band.', 'Raise to shoulder height.', 'Lower slowly.'], { range: [12, 20] }),
  ex('rear_delt_raise', 'Seated rear-shoulder raise', 'rear', 'shoulders back', ['dumbbells'], ['shoulder', 'elbow', 'wrist', 'neck', 'lower_back'], ['Sit on a chair and lean forward from your hips.', 'Use very light weights with soft elbows.', 'Raise them out to the sides, then lower slowly.'], { range: [10, 15] }),
  ex('cable_face_pull', 'Cable face pull', 'rear', 'shoulders back', ['cable'], ['shoulder', 'elbow', 'wrist', 'neck'], ['Set the rope at face height.', 'Pull it towards your face, elbows high.', 'Return slowly.'], { range: [10, 15] }),
  ex('band_pull_apart', 'Band pull-apart', 'rear', 'shoulders back', ['bands'], ['shoulder', 'elbow', 'wrist'], ['Hold the band in front of your chest.', 'Pull it apart until it touches your chest.', 'Return slowly.'], { range: [10, 20] }),
  // calves
  ex('dumbbell_calf_raise', 'Dumbbell calf raise', 'calf', 'calves', ['dumbbells'], ['ankle', 'wrist'], ['Hold dumbbells at your sides.', 'Rise onto your toes.', 'Pause, then lower fully.'], { range: [10, 20] }),
  ex('calf_raise', 'Calf raise', 'calf', 'calves', [], ['ankle'], ['Hold a wall for balance.', 'Rise onto your toes.', 'Lower slowly.'], { range: [12, 25] }),
  // core
  ex('raised_plank', 'Plank with raised hands', 'core', 'core', [], ['shoulder', 'elbow', 'wrist'], ['Put your hands on a sturdy counter.', 'Step back until your body is straight.', 'Tighten your stomach and hold.'], { timed: true, range: [15, 40], next: 'plank' }),
  ex('plank', 'Forearm plank', 'core', 'core', [], ['shoulder', 'elbow', 'lower_back'], ['Elbows under your shoulders.', 'Straight line from head to heels.', 'Brace and breathe.'], { timed: true, range: [20, 60] }),
  ex('dead_bug', 'Dead bug', 'core', 'core', [], [], ['Lie on your back, arms up, knees over hips.', 'Lower the opposite arm and leg slowly.', 'Keep your lower back pressed down.', 'Return and switch.'], { range: [8, 16] }),
  ex('heel_taps', 'Lying heel taps', 'core', 'core', [], [], ['Lie on your back with knees up.', 'Lower one heel to tap the floor.', 'Return and switch, back flat.'], { range: [10, 20], next: 'dead_bug' }),
  ex('bird_dog', 'Bird dog', 'core', 'core back', [], ['knee', 'wrist', 'shoulder'], ['Start on hands and knees.', 'Reach the opposite arm and leg away.', 'Pause, return and switch.'], { range: [8, 16] }),
  ex('side_plank', 'Side plank', 'core', 'core', [], ['shoulder', 'elbow', 'hip', 'neck'], ['Elbow under your shoulder.', 'Lift your hips into a straight line.', 'Hold, then switch sides.'], { timed: true, perSide: true, range: [15, 40] }),
  ex('seated_knee_lift', 'Seated knee lift', 'core', 'core', [], ['hip'], ['Sit tall near the front of a sturdy chair.', 'Lift one knee without leaning back.', 'Lower slowly and switch legs each rep.'], { range: [10, 20] }),
  ex('pallof_press', 'Pallof press', 'core', 'core', ['bands'], ['shoulder', 'elbow', 'wrist'], ['Stand side-on to the band anchor.', 'Press your hands forward.', 'Resist the twist, then return.'], { perSide: true }),
  ex('crunch', 'Crunch', 'core', 'core', [], ['neck', 'lower_back'], ['Lie on your back, knees bent.', 'Lift your shoulder blades off the floor.', 'Lower slowly. Do not pull on your neck.'], { range: [10, 20] }),
  // cardio
  ex('stationary_bike', 'Stationary bike', 'cardio', 'legs heart', ['cardio_machine'], ['knee', 'hip'], ['Set the saddle so your knee stays slightly bent.', 'Ride at a pace where you can still talk.'], { timed: true, range: [180, 300] }),
  ex('march_in_place', 'March in place', 'cardio', 'legs heart', [], ['hip', 'ankle', 'knee'], ['Stand tall.', 'March with a steady rhythm, swinging your arms.'], { timed: true, range: [45, 90] }),
  ex('easy_walk', 'Brisk walk', 'cardio', 'legs heart', [], ['hip', 'ankle', 'knee'], ['Walk outside, in a corridor or on a treadmill.', 'Go fast enough to breathe harder.', 'You should still be able to talk.'], { timed: true, range: [300, 1200] }),
  ex('step_touch', 'Step-touch', 'cardio', 'legs heart', [], ['hip', 'ankle', 'knee'], ['Step to one side and bring the other foot to it.', 'Repeat to the other side in a steady rhythm.', 'Swing your arms to work harder.'], { timed: true, range: [180, 600] }),
  ex('seated_march', 'Seated march with punches', 'cardio', 'legs heart', [], ['hip', 'shoulder', 'elbow'], ['Sit tall near the front of a sturdy chair.', 'March your feet in a steady rhythm.', 'Add light punches forward.'], { timed: true, range: [180, 600] }),
  ex('shadow_boxing', 'Easy shadow boxing', 'cardio', 'shoulders heart', [], ['shoulder', 'elbow', 'wrist'], ['Stand with soft knees.', 'Throw light, relaxed punches.', 'Keep breathing steadily.'], { timed: true, range: [45, 90] }),
  ex('jumping_jacks', 'Jumping jacks', 'cardio', 'legs heart', [], ['impact', 'knee', 'ankle', 'hip', 'shoulder', 'overhead', 'high_exertion'], ['Jump your feet out as your arms go up.', 'Land softly.', 'Return and repeat.'], { timed: true, range: [30, 60], roomy: true, from: 3 }),
  // mobility
  ex('cat_cow', 'Cat-cow', 'mobility', 'back', [], ['wrist', 'knee', 'neck', 'lower_back', 'shoulder'], ['Start on hands and knees.', 'Slowly round your back, then let it dip.', 'Move with your breath.'], { timed: true, range: [30, 60] }),
  ex('hip_flexor_stretch', 'Hip flexor stretch', 'mobility', 'hips', [], ['knee', 'hip'], ['Kneel on one knee on something soft.', 'Shift your hips gently forward.', 'Hold, then switch.'], { timed: true, perSide: true, range: [20, 40] }),
  ex('hamstring_stretch', 'Lying hamstring stretch', 'mobility', 'hamstrings', [], ['hip'], ['Lie on your back.', 'Hold behind one thigh and straighten that leg.', 'Stop at a gentle stretch, then switch.'], { timed: true, perSide: true, range: [20, 40] }),
  ex('chest_stretch', 'Doorway chest stretch', 'mobility', 'chest', [], ['shoulder'], ['Rest your forearm on a door frame.', 'Turn your body away gently.', 'Hold, then switch.'], { timed: true, perSide: true, range: [20, 40] }),
  ex('calf_stretch', 'Wall calf stretch', 'mobility', 'calves', [], ['ankle'], ['Lean on a wall, one leg back.', 'Press the back heel down.', 'Hold, then switch.'], { timed: true, perSide: true, range: [20, 40] }),
  ex('seated_twist', 'Gentle seated twist', 'mobility', 'back', [], ['lower_back', 'neck'], ['Sit tall on a chair.', 'Turn gently to one side.', 'Hold, breathe, then switch.'], { timed: true, perSide: true, range: [20, 30] }),
  ex('joint_circles', 'Wrist and ankle circles', 'mobility', 'joints', [], ['wrist', 'ankle'], ['Sit comfortably.', 'Circle your wrists, then your ankles, both ways.'], { timed: true, range: [30, 60] }),
  ex('deep_breathing', 'Lying deep breathing', 'mobility', 'core', [], [], ['Lie on your back, one hand on your stomach.', 'Breathe in through your nose for four seconds.', 'Breathe out slowly for six.'], { timed: true, range: [60, 120] }),
];

export const exerciseById = new Map(EXERCISES.map((e) => [e.id, e]));
export const exerciseBySlug = new Map(EXERCISES.map((e) => [e.slug, e]));

const easier = new Map(EXERCISES.flatMap((e) => (e.next ? [[e.next, e] as const] : [])));
/** The next easier version, if there is one. */
export const easierThan = (e: Exercise) => easier.get(e.slug);
/** All versions of an exercise, easiest first. Just itself when there are no others. */
export function versionsOf(e: Exercise): Exercise[] {
  let first = e;
  for (let p = easierThan(first); p; p = easierThan(first)) first = p;
  const out = [first];
  for (let n = first.next; n; n = out[out.length - 1]!.next) out.push(exerciseBySlug.get(n)!);
  return out;
}
