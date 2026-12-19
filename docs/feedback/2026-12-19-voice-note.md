# Feedback voice note, 19 December 2026

A 91-second WhatsApp voice note from the owner, in Jordanian Arabic, after he saw the demo.

**How it was transcribed:** open-source Whisper (large-v3), run inside the development sandbox, so the audio was not sent to any outside service. Three passes were compared: the whole note, the whole note without hint words, and overlapping 12-second pieces. Words in [brackets] are unclear or are best guesses.

## Transcript (Arabic, lightly cleaned)

<div dir="rtl">

**0:00** آه مرحبا عبد الرحمن. هلّأ شوف، إحنا السيستم اللي عنّا سيستم قديم، [مايكروس] سيستم، Point of Sale، أوراكل [مايكروس]. فهذا نظام [قديم]. كل الأنظمة الجديدة صارت iOS وأندرويد، زي تبع [Foodics]، أسهل بالتعامل وأسهل في كل شي.

**0:18** إحنا مشكلتنا مش في الـ Point of Sale. مشكلتنا إنه النظام اللي عنّا ما برتبط على شاشات في المطبخ، هاي اللي بتتحكّم في الأوردرات. يعني مش عارفين... المفروض يرتبط، بس الشركة مش [راضية] تربط، وبيقول لك في صعوبات.

**0:38** بنربطه على تطبيق، بنربطه على Web Ordering، بنربطه على كول سنتر، بنربطه على موبايل، بنربطه على شركة الدليفري. [مش] نظام متخلّف، يعني نظام قديم.

**0:50** يعني إحنا اشتريناه قبل خمسطعش، ستطعش، سبعطعش سنة. اشتريناه قبل سبعطعش سنة. أوكي، صار في بعض الأبديتات عليه، بس السيستم نفسه قديم. [غير واضح]

**1:02** الأنظمة الجديدة كلها أندرويد و iOS زي الموبايل، أسهل، وبتشتغل [لمّا يقطع] النت، [بتضل] تشتغل في المحل. [بتشبك] عالواي فاي: البرنترات والشاشات كلها على نفس الواي فاي تبع المحل. بعدين [لمّا] يرجع النت، بعمل أبلود لكل الأوردرات وبوديهم عالسيرفر.

**1:25** يعني النظام الجديد أفضل. فإحنا فعليًا راح نغيّر النظام، بس مش هسّا.

</div>

## English translation

**0:00** Hi Abdulrahman. Look, the system we have is old: a [Micros] point-of-sale system, Oracle [Micros]. So it's an [old] system. All the new systems are iOS and Android now, like [Foodics]: easier to use and easier in everything.

**0:18** Our problem isn't the point of sale itself. Our problem is that our system doesn't connect to the kitchen screens, the ones that control the orders. We... it's supposed to connect, but the company [won't] connect it and says there are difficulties.

**0:38** We'd connect it to an app, to web ordering, to the call center, to mobile, to the delivery company. It's [not] a backward system, it's an old system.

**0:50** We bought it 15, 16, 17 years ago. We bought it 17 years ago. OK, it has had some updates, but the system itself is old. [unclear]

**1:02** The new systems are all Android and iOS, like a phone. They're easier, and they keep working in the shop [when] the internet cuts out. The printers and the screens are all on the shop's own Wi-Fi. Then [when] the internet comes back, it uploads all the orders to the server.

**1:25** So the new system is better. We are actually going to change the system, just not now.

## What he said, point by point

1. **Current till system:** an Oracle MICROS point-of-sale system, bought about 17 years ago. It has had updates, but it is old.
2. **The real problem is not the till.** The current system does not connect to **kitchen display screens** that manage orders. The vendor won't do it and says it is difficult.
3. **Orders come from many channels** that he wants connected: their own app, web ordering, the call center, mobile, and the delivery company.
4. **What he likes in newer systems** (he named Foodics as an example):
   - they run on iOS and Android, like a phone, and are easier to use;
   - they **keep working when the internet cuts out**: printers and kitchen screens run on the shop's own Wi-Fi;
   - orders upload to the server when the internet comes back.
5. **Decision:** they will replace the point-of-sale system, **but not now**. No date was given.

## What he did not mention

- Nothing about the Dawam demo itself: checklists, photos, temperatures, alarms, the daily report, the owner dashboard or shortages.
- No change requested to the demo, and no yes or no on going ahead with it.

## What this means for Dawam (analysis, not his words)

- His biggest pain point is **orders and kitchen screens**, which is a different product from Dawam, a point-of-sale and kitchen display system.
- **"Works when the internet cuts out"** matters to him. The full Dawam app should keep working offline and sync later. The demo already stores everything on the phone; the Supabase version needs an offline queue too.
- When they choose a new point-of-sale system, Dawam could later read sales or order data from it, if that system has an API. This is a suggestion only.

## Questions to ask him

1. Did he try the demo? Does he want the operations app (checklists, alarms, reports, shortages) to go ahead?
2. Was this note an answer to a question about his systems, or is he asking for help with orders and kitchen screens?
3. "Not now": roughly when does he expect to change the point-of-sale system?
4. Which delivery companies does he use, and does he already have an app or web ordering?
