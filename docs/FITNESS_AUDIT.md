# Fitness audit: workout planning, progression, duration and food targets

Date: 2026-12-22. Status: **approved and implemented, awaiting review on the phone.** Sections 1 to 7 are the original audit and describe the app before the change. Section 8 on describes what was built.

All people in this document are invented examples. It contains no personal data.

How it was done: the current planner was read and run as it is, across 7 durations, 3 experience levels, up to 6 equipment sets, 4 goals and 7 workout types. The proposed rules were built as a throwaway prototype outside the project and run the same way. TRACK is not a medical device, and this is not medical advice.

Labels used below:
- **[E]** evidence or a published guideline
- **[A]** an implementation assumption: a sensible number chosen for the app, not something a study prescribes

---

## 1. What is already sound

- Full body on 2 to 3 non-consecutive days is the automatic choice for beginners. This matches ACSM 2009 [E1].
- 8 to 12 reps with 3 sets per exercise is inside the novice range of 1 to 3 sets [E1].
- "More reps first, then more weight" is an accepted form of progression [E1].
- Exercises that load a recorded limitation are never offered, in plans or swaps.
- Weekly volume at three 60-minute sessions is reasonable: about 9 to 10 direct sets per main movement.
- Calorie targets have a floor, a 20% cap on the deficit, and no deficit at a low body weight.

## 2. Weaknesses found

Severity: **High** = can give an unsuitable plan. **Medium** = weaker results or wrong information. **Low** = polish.

| # | Severity | Finding | Measured |
|---|---|---|---|
| 1 | High | No easing in. A new beginner's first 60-minute session is the full programme. | 26 sets, 9 exercises, 60 s rests on day 1 |
| 2 | High | Beginners can be scheduled for six hard days in a row. | 156 sets a week, 26 each day. ACSM: 2 to 3 days for novices [E1] |
| 3 | High | Easier versions exist but are never chosen. Sit-to-stand, step-up, split squat and bird dog are reachable only by swapping. Failing a bodyweight exercise never leads to an easier one. | 16 of the library's exercises are never picked for a new user |
| 4 | High | Time off is ignored. After a 3-month break the app can still raise the weight. | 12.5 kg became 15 kg after a gap from 1 September to 21 December |
| 5 | High | Big dumbbell jumps are allowed after a few extra reps. | 5 kg to 10 kg, a 100% jump. ACSM: 2 to 10% [E1] |
| 6 | High | No health questions before training. The "heart, breathing or blood pressure" limitation removes only very hard and jumping exercises, and keeps full volume and short rests. | By reading the code |
| 7 | Medium | Height and body weight do not affect the workout at all. | 172 cm and 95 kg gives exactly the same plan as 155 cm and 150 kg |
| 8 | Medium | Effort is never asked for, so "too easy" and "too hard" are invisible unless reps are missed. The database already has an effort column that is not used. | By reading the code |
| 9 | Medium | "Lose fat" shortens rest to 60 s and raises reps to 10 to 15. Fat loss comes mainly from the calorie deficit. Short rests cost reps and load. | Rests over 60 s show a small, uncertain muscle benefit [E4] |
| 10 | Medium | Cardio is token: three bouts of 45 to 90 s, only for some goals, and it drops out of some short sessions. Steps are not connected to it. | About 3 to 4 minutes a session. Guideline: 150 minutes or more a week [E2, E3] |
| 11 | Medium | Pushing outweighs pulling. Upper back and rear shoulders get little work. | 18 pushing sets to 9 pulling sets a week |
| 12 | Medium | A short barbell cannot be recorded. The option says "Barbell and rack", beginners never get a barbell exercise, and plate weights are not stored. Someone with a bar but no rack and no dumbbells could be given a back squat at intermediate level. | Ticking "barbell" changes nothing for a beginner |
| 13 | Medium | Any knee limitation, even mild, removes every squat, lunge and step. This is safe but blunt. Exercise probably helps knee osteoarthritis [E9]. | Lower body becomes hinges, bridges and calf raises only |
| 14 | Medium | A misleading control: unticking a movement in a limitation has no effect. The app adds it back. | Confirmed by running it |
| 15 | Medium | Weight goes up after one good session. ACSM suggests two in a row [E1]. | By reading the code |
| 16 | Medium | Duration is only an upper limit. See section 3. | Half of plans fall short |
| 17 | Medium | Protein is low for people with a high body weight. See section 7. | 115 g at 140 kg, or 0.82 g/kg |
| 18 | Low | With no equipment there is no real pulling exercise. Lying raises are not a full replacement for a row. | Cannot be fixed by software. The app should say so |

The current rules treat an overweight beginner the same as any other beginner. The answer is **not** to assume limits from body weight. It is to find out what the person can do, and start there.

## 3. Duration

### Today

| Selected | In your range, by the app's own estimate |
|---|---|
| 15 | 465 of 504 |
| 20 | 422 of 504 |
| 30 | 502 of 504 |
| 45 | 490 of 504 |
| 60 | 459 of 504 |
| 75 | 318 of 504 |
| 90 | 169 of 504 |

Worst case: a 90-minute request that produced 30 minutes, with no explanation.

The estimate itself is also incomplete. It has no cooldown, no weight changes and no side changes. It counts a rest after the last set, which hides part of the gap. When the same plans are timed item by item, only **888 of 1,764 (50%)** land in your range. **Every miss is too short, none is too long.**

Also: the preview does not offer 75 or 90 minutes, shows no breakdown, and the week view shows the time you asked for instead of the time the plan takes. Actual durations are stored but never used.

### Proposed calculation

| Part | Value | Basis |
|---|---|---|
| Warm-up | 2 to 8 min by length, easy movement | [A] |
| One lighter set of the first weighted exercise | 75 s with its rest | [A]. Exercise-specific warm-ups: [E5] |
| Rep speed | 3.5 s for big movements, 3 s for small ones | [A] |
| One-sided exercises | Both sides counted, plus 10 s to change | [A] |
| Rest, legs and hips | 120 s | [E1] suggests 2 to 3 min for main lifts, 1 to 2 for the rest |
| Rest, upper body | 90 s | [E4] little extra benefit seen above 90 s |
| Rest, small muscles / core | 75 s / 45 s | [A] |
| Between exercises | 60 s | [A] |
| Setup | none 20 s, bands or machines 30 s, dumbbells 45 s, barbell 90 s | [A] |
| Cardio | the minutes shown | |
| Cooldown | 1 to 5 min | [A] |

### How the target is met

1. Start with the most important movements.
2. Add sets, then useful accessory exercises, up to the limits in section 4.
3. Use low-impact cardio for the remaining time, up to its own limit. It is useful work, not filler.
4. In 15 and 20-minute sessions, alternate two exercises for different muscles. Each muscle still rests. Pairing exercises saves time [E5].
5. Never lengthen rests, repeat an exercise or pass a limit to fill time.
6. If the target still cannot be met, say why and offer the best alternative: a shorter session, or full body instead of a narrow split.

### Prototype result

3,024 combinations: 7 durations × 3 levels × 3 stages × 6 equipment sets × 8 workout types.

| Selected | In range | Alternative offered |
|---|---|---|
| 15 | 432 of 432 | 0 |
| 20 | 426 of 432 | 6 |
| 30 | 432 of 432 | 0 |
| 45 | 424 of 432 | 8 |
| 60 | 387 of 432 | 45 |
| 75 | 291 of 432 | 141 |
| 90 | 108 of 432 | 324 |

2,500 are in range, 524 get an alternative, and none is left without an answer. For beginners, 90 minutes is always redirected, usually to 60 plus an optional walk another time. That is deliberate.

The prototype can still give too much core work in bodyweight splits, up to 28 sets a week. The real version needs a weekly limit per muscle, not only a limit per session.

### Learning from your sessions

- After 3 completed sessions, compare actual with estimated time and use the median of the last 5. [A]
- Limit the correction to between 0.8 and 1.25 times, so one odd day cannot distort it. [A]
- Ignore paused time, unfinished sessions and sessions with skipped exercises.
- Preview: total, then warm-up, exercise, rest, setup and changes, cardio, cooldown.

## 4. Proposed planning rules

### Find the starting point, do not assume it

A short optional check, repeatable at any time. "I don't know" starts with the easier version.

| Check | Used for |
|---|---|
| Stand up from a chair without hands, 8 times | Chair squat, or a free squat |
| Push-up at a wall, counter or floor | Push-up height |
| Step onto a low step holding a support | Step-ups, or bridges instead |
| Get down to the floor and up again comfortably | Floor exercises, or standing and seated versions |
| Hip hinge with a flat back | Romanian deadlift, or glute bridge first |
| Walk 10 minutes and still talk | Cardio starting time |
| Time since last regular training | Starting stage |

What each input does:

| Input | Effect |
|---|---|
| Body weight and height | Calories and protein. In workouts they add context to bodyweight exercises: a push-up or step-up is a heavier lift for a heavier person, so the check decides the version. They never remove an exercise on their own |
| Experience and time off | Stage, weekly limits, number of hard days |
| Current strength | Your logged weights and reps, plus the check |
| Exercise tolerance | One question per exercise: how many more could you have done? |
| Mobility and pain | The check, limitations, and a "this hurt" button that stops the exercise and offers a different one |
| Equipment | Exact weights you can make, including bar and plates |
| Past sessions | Weight, reps, version and time estimates |

### Health questions first

Three short questions: known heart, metabolic or kidney disease; symptoms such as chest pain, fainting or unusual breathlessness; and any medical advice to limit exercise. These follow the factors in the ACSM screening model [E8]. Any yes: TRACK advises checking with a doctor and offers only light activity until you confirm. A high body weight alone is not a reason for clearance.

### Stages for beginners and people returning

| Stage | Sets per exercise | Sets per session | Effort |
|---|---|---|---|
| Weeks 1 to 2 | 2 | up to 12 | could do 3 to 4 more |
| Weeks 3 to 4 | 2 to 3 | up to 15 | could do 2 to 3 more |
| Week 5 onwards | 3 | up to 18 | could do 2 to 3 more |

Gradual build-up is guideline advice [E2, E3]. The exact weeks and limits are [A]. Advancing depends on completed sessions, not the calendar. Training to failure is not needed [E6].

| Level | Hard days a week | Sets per session, at most |
|---|---|---|
| Beginner | 2 to 3, at most 4 with upper/lower | 18 |
| Intermediate | 3 to 4 | 22 |
| Advanced | 4 to 5 | 26 |

Days follow ACSM 2009 [E1]. The set limits are [A]. Extra chosen days become walking or mobility.

Weekly sets per muscle: about 4 is a useful minimum [E5], and around 10 is a sensible goal for muscle growth [E6]. A beginner starts at 4 to 6 and builds from there.

### Easier and harder versions

| Movement | Easier → harder |
|---|---|
| Squat | High chair → chair → dumbbell to chair → goblet squat |
| Single leg | Hand-supported low step → supported split squat → reverse lunge |
| Hinge | Glute bridge → dumbbell Romanian deadlift → barbell version |
| Push-up | Wall → counter → low bench → floor |
| Row | Hand-supported dumbbell row → barbell row |
| Press overhead | Seated → standing. A raised push-up replaces it if overhead is uncomfortable |
| Core | Heel taps → dead bug → raised plank → floor plank |

Move down after two sessions below the target reps, or at once if it hurts.

### Low-impact cardio

Walking, marching in place, step-touch, low step-ups, seated marching with punches, easy shadow boxing, and an exercise bike. Effort: you can talk but not sing. No jumping by default for beginners. EASO advises 150 to 200 minutes a week of at least moderate aerobic exercise for fat loss, and expects only about 2 to 3 kg from exercise alone [E3]. Workouts supply part of that, and walking on other days the rest. High-intensity intervals are not offered: EASO advises them only after a heart-risk assessment and with supervision [E3].

### Progression

1. Reach the top of the rep range on every set, in **two sessions in a row** [E1].
2. If the next available weight is up to 10% heavier, use it [E1].
3. If it is a bigger jump, first add reps, then a slower lowering, then a set. Then try the new weight at the bottom of the range for the first set only. [A]
4. "Could do 5 or more" twice: move up sooner. "Nothing left" or missed reps twice: drop one step. [A]
5. Time off: under 2 weeks, continue. 2 to 4 weeks, repeat the last weight with one set fewer. Over 4 weeks, start about 20% lighter at the first stage. [A] Strength falls with time off [E10], but in one trial people regained it within about 5 weeks after a 10-week break [E11].
6. Lighter week: suggested when performance drops in several exercises, not on a fixed date. [A]

### Limitations

Full exclusion stays the default. The unticking problem needs a decision (section 8).

### Short barbell without a rack

Record bar weight, plates and whether there is a rack. Without one: deadlift variations, rows, glute bridges and curls. No back squat and no bench press.

## 5. Sample weeks

Profiles 1 to 4 were generated by the prototype and timed with the model above. Profile 5 is described, not generated. "2×" means two sets.

### Profile 1: overweight beginner, home, adjustable dumbbells and short barbell, 3 × 60 min, fat loss

Example person: 172 cm, 95 kg, no limitations.

**Weeks 1 to 2** (12 sets a session, 8 to 12 reps, stop with 3 to 4 left)

| Monday, 59 min | Wednesday, 59 min | Friday, 58 min |
|---|---|---|
| Dumbbell squat to a chair 2× | Barbell glute bridge, padded 2× | Dumbbell squat to a chair 2× |
| Dumbbell floor press 2× | Seated dumbbell shoulder press 2× | One-arm dumbbell row, hand support 2× |
| One-arm dumbbell row, hand support 2× | Dumbbell pullover on the floor 2× | Raised push-up 2× |
| Dumbbell Romanian deadlift 2× | Low step-up, hand support 2× | Dumbbell Romanian deadlift 2× |
| Dead bug 2× | Raised-hands plank 2 × 25 s | Bird dog 2× |
| Barbell curl 2× | Rear-shoulder raise 2× | Lateral raise 2× |
| Easy marching or walking, 20 min | Same, 20 min | Same, 20 min |

Monday in full: warm-up 6.0, exercise 7.8, rest 9.0, changes 6.3, setup 6.1, cardio 20.0, cooldown 4.0 = **59.3 min**. The 20 minutes can be split into two blocks. Other days: easy walking, building up slowly.

**Weeks 3 to 4:** 15 sets, 13 to 14 min cardio, about 60 min each.

**Week 5 onwards:** 17 sets, 9 to 10 min cardio, 60 min each. If you are ready, the barbell Romanian deadlift and barbell row replace the dumbbell hinge and the pullover. More walking moves to other days.

Weekly sets, counting a helping muscle as half [E7]:

| Muscle | Weeks 1–2 | Weeks 3–4 | Week 5+ |
|---|---|---|---|
| Front of thigh | 6 | 8 | 9 |
| Back of thigh | 5 | 5.5 | 7.5 |
| Glutes | 7 | 9 | 10.5 |
| Chest | 5 | 7.5 | 6 |
| Back | 5 | 7.5 | 9 |
| Shoulders | 6 | 8 | 8 |
| Core | 6 | 6 | 9 |

**Why this plan**
- **Exercises:** the chair sets a safe, repeatable depth. The floor press limits how far the shoulder travels and needs no bench. A supported row spares the lower back. The bridge trains the hips with little knee bend. The step-up is low and supported.
- **Sets:** two are enough to learn and to limit soreness. Three come once you recover well.
- **Reps:** 8 to 12 suits novices [E1] and leaves room to add reps when weights jump.
- **Rest:** 2 minutes for legs and 90 seconds for upper body keeps reps and form up.
- **Muscle retention:** resistance training during a diet reduces the loss of lean mass, while aerobic training alone did not (moderate evidence) [E3].

### Profile 2: returning after a long break, no equipment, 3 × 30 min

| Day A, 29 min | Day B, 30 min | Day C, 29 min |
|---|---|---|
| Sit-to-stand 2× | Glute bridge 2× | Sit-to-stand 2× |
| Raised push-up 2× | Raised push-up 2× | Lying Y raise 2× |
| Lying Y raise 2× | Lying Y raise 2× | Raised push-up 2× |
| Glute bridge 2× | Low step-up 2× | Glute bridge 2× |
| Marching 6 min | Marching 5 min | Marching 6 min |

The app would say plainly that pulling strength is limited here, and that one band or dumbbell fixes it.

### Profile 3: intermediate, dumbbells and bench, 4 × 45 min, muscle

- **Upper, 45 min, twice a week:** bench press 3×, one-arm row 3×, seated shoulder press 3×, pullover 2×, rear-shoulder raise 2×, 5 min cardio.
- **Lower, 46 min, twice a week:** goblet squat 3×, Romanian deadlift 3×, supported split squat 3×, glute bridge 3×, calf raise 3×.

8 to 12 sets a week for thighs, chest, back and shoulders.

### Profile 4: intermediate, gym, 3 × 60 min, fat loss

- **A, 60 min:** goblet squat 3×, bench press 3×, cable row 3×, leg curl 3×, dead bug 3×, curl 2×, 12 min cardio.
- **B, 61 min:** barbell glute bridge 3×, machine shoulder press 3×, lat pulldown 3×, split squat 3×, raised plank 3×, rear-shoulder raise 2×, 11 min cardio.
- **C, 60 min:** goblet squat 3×, cable row 3×, raised push-up 3×, leg curl 3×, bird dog 3×, lateral raise 3×, 12 min cardio.

### Profile 5: beginner with a recorded knee limitation

Same week as Profile 1, but squats and step-ups are left out. Glute bridges and hinges replace them, and cardio is shadow boxing or seated punches. If a professional has cleared some knee movement, the user can allow it (decision 2 in section 8).

## 6. What changes for whom

| Person | Start |
|---|---|
| Overweight, active job, passes every check | Normal beginner plan. No restrictions |
| Overweight, new to exercise, finds chair stands hard | Higher chair, wall push-ups, supported steps |
| Average weight, same difficulty | The same easier versions |
| Trained before, 6 months off | Familiar exercises, first stage, about 20% lighter |

## 7. Calories and protein

### Today

| Example | Maintenance | Target | Deficit | Expected loss a week | Protein |
|---|---|---|---|---|---|
| Male, 25, 172 cm, 95 kg, light activity | 2,620 | 2,100 | 520 (20%) | 0.50% | 120 g (1.26 g/kg) |
| Male, 30, 172 cm, 120 kg, light activity | 2,930 | 2,340 | 590 (20%) | 0.45% | 120 g (1.00 g/kg) |
| Female, 35, 170 cm, 140 kg, sedentary | 2,550 | 2,040 | 510 (20%) | 0.33% | 115 g (0.82 g/kg) |
| Female, 40, 160 cm, 80 kg, sedentary | 1,730 | 1,380 | 350 (20%) | 0.40% | 100 g (1.25 g/kg) |

**Sound:** Mifflin-St Jeor is the usual choice, including in obesity [E12]. The pace is moderate and inside the CDC's 1 to 2 lb a week for these examples or slower [E13]. Floors of 1,200 and 1,500 kcal match the low end of common guideline ranges [E14].

**Weak:**
1. The estimate can be off by more than 10% for an individual, more often in people with obesity [E12]. The app never corrects it from your real weight trend.
2. Predicted dates assume a steady pace. Real loss slows as the body adapts [E15].
3. The deficit can pass 500 kcal a day. A meta-analysis advises staying at or below that to protect lean mass while training [E16].
4. Protein stops rising with body weight above BMI 25. At high body weights it falls below 1.0 g/kg, which is linked to more muscle loss [E17].
5. No caution for pregnancy, breastfeeding, kidney disease, diabetes medicine or a history of eating disorders.

### Proposed

- Deficit: the smallest of 0.5% of body weight a week, 20% of maintenance, or **500 kcal**.
- Protein for BMI above 25: **1.5 g per kg of adjusted weight**, where adjusted weight = weight at BMI 25 + a quarter of the rest. The ESPEN fact sheet uses this formula with 1.0 to 1.5 g/kg [E18]. The 95 kg example stays at 120 g, and the 140 kg example rises from 115 to about 135 g.
- After 3 to 4 weeks with enough weigh-ins and food logs, suggest a change of at most 100 to 150 kcal, with the reason. You accept or decline. [A]
- Show a date range, not a single date.
- Show an uncertainty note, and advise a professional for the conditions in point 5.
- Do not add workout calories back automatically. [A]

## 8. What was built

### The planner now

| Topic | Rule | Basis |
|---|---|---|
| Level | Nine steps, three per level. Your first answer only picks the start. Good logged sessions move you up; two hard ones in a row, or a long break, move you down. Weeks never do | [A], levels from [E1] |
| Good session | At least 80% of the sets done and 80% of them at or above the target reps, on a day you did not mark as tired | [A] |
| Good sessions per step | 4, 6, 60, 8, 12, 240, 8, 12. The two large numbers are the level changes: about 5 months at three sessions a week, then about 15 months at four | [A], from "about 6 months" [E1] |
| Hard days a week | Beginner 3 to 4, intermediate 4, advanced 4 to 5. After three weeks of data also no more than you really manage plus one | [E1], limits [A] |
| Splits | Automatic by hard days: full body, upper/lower, push/pull/legs. Muscle-group split from intermediate level with four hard days. Otherwise TRACK says why it chose another one | [A], two sessions a week or more [E6] |
| Sets per session | 12, 15, 18, 18, 20, 22, 22, 24, 26 by step | [A] |
| Sets per exercise | 2 at first, 3 from step two, up to 4 for advanced | 2 to 3 [E6], rest [A] |
| Weekly sets per muscle | A new session adds no more once 10 to 20 are reached, by step. Helping muscles count half and may go a little above | [E6, E7], limits [A] |
| Reps | 8 to 12. Strength: 5 to 8, beginners 6 to 10. Endurance: 12 to 20 | [E1] |
| Rest | Weighted leg work 120 s, everything else 90, 75 or 45 s. 150 s for strength goals after the beginner level. The goal "lose fat" no longer shortens it | [E1, E4] |
| Adding weight | Two sessions in a row at the top of the range, no strain, and the next weight at most 10% heavier | [E1] |
| Bigger jumps | Never prescribed. First 3 more reps, then a 3-second lowering, then one extra set, then more reps again. A jump up to 25% is mentioned as something to try on one set | [A] |
| Too hard | One hard session: same weight. Two in a row: one weight step or one exercise version back | [A] |
| Pain | The exercise stops and is not planned again until you say it is fine. Then it restarts about 20% lighter | [A] |
| Time off | From 2 weeks: same weights, fewer sets. Over 4 weeks: first step of your level and 20% lighter. Over 12 weeks: one level lower. Over 26 weeks: 35% lighter. Lost steps return in half the sessions | [A], direction from [E10, E11] |
| Cardio | Low impact only, at most a third of the session and 20 to 30 minutes | [A], weekly goal [E2, E3] |
| Health answers | Easy movement and stretching only, until you confirm that a doctor cleared you. With chest pain, fainting or unusual breathlessness: no workout at all | [E8], the strict "no workout" is [A] |
| Starting check | Picks the version of an exercise. It never counts as medical clearance. Body weight alone changes nothing in a workout | [A] |
| Limitations | Everything that loads the area stays out. Single movements return only after you confirm that a professional allowed them, per limitation, with the date saved | [A] |

### Equipment

- The app calculates every weight you can make from the empty handle, the short bar and the plates you own. Both ends always match. Two dumbbells share the plates.
- You choose whether you write down the weight of each dumbbell or of both together. Plans and records always compare per dumbbell. Old sets keep the meaning they had.
- Back squat and bench press at home need a rack with safety bars. Rows, bridges, Romanian deadlifts and curls do not.

### Food targets

- Deficit: the smallest of 0.5% of body weight a week, 20% of maintenance, and 500 kcal [E16]. A gentle pace stops at 250 kcal [A].
- Protein: up to BMI 25, 1.6 g per kg of **actual** weight [A, within the ranges in E17]. Above it, 1.5 g per kg of an **adjusted** weight [E18], and never less than 1.6 g per kg of the **reference** weight at BMI 25, so the number does not dip [A]. Without a muscle, strength or fat-loss goal: 1.2 g [A]. Your target weight is never used. The app shows which weight it used.
- Trend correction: only after 3 weeks with 8 weigh-ins and 14 days of food logs. One step of 100 to 150 kcal, at most every 3 weeks and 300 kcal in total. You accept or decline [A].
- Pregnancy or an eating disorder: no deficit. Kidney disease: no protein number. Diabetes medicine: a warning. Each says to ask a professional.

### Duration, measured

4,851 combinations: 7 lengths × 9 steps × 7 equipment sets × 11 workout types. The old planner reached the range in half of its cases, timed item by item.

| Selected | On target | Explained, with an alternative that works |
|---|---|---|
| 15 | 675 of 693 | 18 |
| 20 | 693 of 693 | 0 |
| 30 | 689 of 693 | 4 |
| 45 | 677 of 693 | 16 |
| 60 | 636 of 693 | 57 |
| 75 | 475 of 693 | 218 |
| 90 | 223 of 693 | 470 |

`tests/fitness/matrix.test.ts` runs these again with knee, back, and shoulder plus wrist limitations.

### Before and after, one 60-minute session

Invented example: beginner, 172 cm, 95 kg, adjustable dumbbells and a 6 kg bar, goal fat loss, first session, no answers to the starting check.

| Before | After |
|---|---|
| Goblet squat 3 × 10–15, 60 s rest | Dumbbell squat to a chair 2 × 8–12, 120 s |
| Dumbbell floor press 3 × 10–12, 60 s | Dumbbell floor press 2 × 8–12, 90 s |
| One-arm dumbbell row 3 × 10–12, 60 s | One-arm dumbbell row 2 × 8–12, 90 s |
| Dumbbell Romanian deadlift 3 × 10–12, 60 s | Dumbbell Romanian deadlift 2 × 8–12, 120 s |
| March in place 3 × 45–90 s | Plank with raised hands 2 × 15–40 s, 45 s |
| Forearm plank 3 × 20–60 s | Dumbbell curl 2 × 10–15, 75 s |
| Shoulder press 3, curl 3, calf raise 2 | March in place, 20 min easy |
| **26 sets** on day one | **12 sets** on day one |

| Minutes | Before, itemised | After |
|---|---|---|
| Warm-up | 6.0 | 6.0 |
| Lifting | 16.9 | 8.0 |
| Rest | 14.5 | 9.0 |
| Setup and changes | 15.3 | 11.6 |
| Cardio | 6.8 | 20.0 |
| Cool-down | 4.0 | 4.0 |
| Total | 64 (the app said 59) | 59 |

With six training days chosen, the old week was upper, lower, upper, lower, upper, lower: 156 sets. The new one is full body A, B and C with walking and mobility between: 36 sets in week one, 51 sets from the third step.

### Weekly sets of the same person, when sessions go well

| Muscle | Week 1 | Week 6 |
|---|---|---|
| Front of thigh | 6 | 9 |
| Back of thigh | 5 | 7.5 |
| Glutes | 7 | 10.5 |
| Chest | 5 | 7.5 |
| Back | 7 | 10 |
| Shoulders | 6 | 7 |
| Core | 6 | 9 |

## 9. Tests per finding

`tests/fitness/audit.test.ts` has one group per finding, 1 to 18, and simulates whole training blocks of 12 to 30 weeks. `matrix.test.ts` covers the combinations. `repo.test.ts` covers saving offline, and `tests/ui/adaptive.test.tsx` presses the buttons on the screens.

**Not proven by tests:** the seconds per part are assumptions until you have logged real sessions. After three complete workouts the app corrects them to your pace, between 0.8 and 1.25 times. No doctor or trainer has reviewed the plans.

## 10. References

**How far each source was checked before implementation** (2026-12-22). "Full text" and "Abstract" were read directly, mostly through Europe PMC. "Summary" means an extract only. Rules that rest on an abstract or summary use only the number stated there.

| Ref | Source | Checked |
|---|---|---|
| E1 | ACSM 2009, *Progression models in resistance training for healthy adults*. [PubMed](https://pubmed.ncbi.nlm.nih.gov/19204579/) | Abstract. Novice 8 to 12 reps, 2 to 3 days; increase load 2 to 10% |
| E2 | WHO 2020 guidelines on physical activity. [PMC](https://pmc.ncbi.nlm.nih.gov/articles/PMC7719906) | Full text |
| E3 | Oppert et al. 2021, EASO, exercise in adults with overweight and obesity. [PMC](https://pmc.ncbi.nlm.nih.gov/articles/PMC8365734) | Extracts of the full text |
| E4 | Singer et al. 2024, rest between sets and muscle growth. [PMC](https://pmc.ncbi.nlm.nih.gov/articles/PMC11349676) | Abstract. Small benefit above 60 s, none seen above 90 s, uncertain |
| E5 | Iversen et al. 2021, *No time to lift?* [PMC](https://pmc.ncbi.nlm.nih.gov/articles/PMC8449772) | Full text |
| E6 | ACSM 2026, resistance training position stand. [PMC](https://pmc.ncbi.nlm.nih.gov/articles/PMC12965823) | Full text. 2 to 3 sets, 10 or more weekly sets for growth, failure not needed |
| E7 | Pelland et al. 2026, weekly sets and the half-set counting method. [PubMed](https://pubmed.ncbi.nlm.nih.gov/41343037/) | Abstract. Now peer reviewed |
| E8 | Riebe et al. 2015, ACSM pre-exercise screening. [Record](https://digitalcommons.uri.edu/kinesiology_facpubs/180) | Abstract. The detailed decision chart was not read |
| E9 | Cochrane 2024, exercise for knee osteoarthritis. [PubMed](https://pubmed.ncbi.nlm.nih.gov/39625083/) | Abstract. Replaces NICE NG226, which refused automated reading |
| E10 | McMaster et al. 2013, strength in elite rugby and football. [PubMed](https://pubmed.ncbi.nlm.nih.gov/23529287/) | Abstract. **Corrected:** the audit had credited this record to other authors. Strength held for about 3 weeks and fell after 5 to 16. Elite athletes, so only the direction is used |
| E11 | Halonen et al., 10-week break and retraining. [PMC](https://pmc.ncbi.nlm.nih.gov/articles/PMC12659766) | Abstract |
| E12 | Frankenfield et al. 2005, resting energy equations. [Penn State](https://pure.psu.edu/en/publications/comparison-of-predictive-equations-for-resting-metabolic-rate-in-/) | Abstract |
| E13 | CDC, steps for losing weight. [CDC](https://www.cdc.gov/healthy-weight-growth/losing-weight/index.html) | Read |
| E14 | AHA/ACC/TOS 2013 guideline. [PMC](https://pmc.ncbi.nlm.nih.gov/articles/PMC5819889) | Full text. Not checked for a newer version |
| E15 | Hall et al. 2011, energy balance and body weight. [PubMed](https://pubmed.ncbi.nlm.nih.gov/21872751/) | Abstract |
| E16 | Murphy and Koehler 2022, energy deficit and lean mass. [PubMed](https://pubmed.ncbi.nlm.nih.gov/34623696/) | Abstract. Advises staying below about 500 kcal a day |
| E17 | Kokura et al. 2024, protein and muscle during weight loss. [PubMed](https://pubmed.ncbi.nlm.nih.gov/39002131/) | Abstract |
| E18 | ESPEN fact sheet, adjusted body weight and protein. [ESPEN](https://www.espen.org/images/files/ESPEN-Fact-Sheets/ESPEN-Fact-Sheet-Nutritional-risk-OMM.pdf) | Summary. Written for people on obesity medicine, 1.0 to 1.5 g per kg |
| E19 | Halperin et al. 2022, how well people judge reps left. [PubMed](https://pubmed.ncbi.nlm.nih.gov/34542869/) | Abstract. Off by about one rep, so the app only acts on clear answers |
