# Image Credits

All photographs in `public/images` are real, freely-licensed images from **Wikimedia Commons**,
downloaded locally by `scripts/fetch-images.ts` (never hotlinked). Each photograph is stored with a compact
`-sm` rendition used for responsive `srcset` attributes on small screens and slow networks.

CC BY / CC BY-SA licences require attribution: if you reuse or redistribute these images, credit the
photographer/creator listed below and keep the licence terms of each image.

| Local file | Description / alt text | Source title | Photographer / creator | Licence | Source page |
| --- | --- | --- | --- | --- | --- |
| `hero-classroom.jpg` | Pupils learning together in a classroom in Nigeria | A corp member and his students final picture.jpg | Dejazzeez | CC BY-SA 4.0 | [Wikimedia Commons](https://commons.wikimedia.org/wiki/File:A_corp_member_and_his_students_final_picture.jpg) |
| `level-creche.jpg` | Toddlers playing with toys at a creche | African children playing.jpg | Rnyakim | CC BY-SA 4.0 | [Wikimedia Commons](https://commons.wikimedia.org/wiki/File:African_children_playing.jpg) |
| `level-kg.jpg` | Kindergarten children learning through play | African children doing house chores.jpg | Obaro4real | CC BY-SA 4.0 | [Wikimedia Commons](https://commons.wikimedia.org/wiki/File:African_children_doing_house_chores.jpg) |
| `level-nursery.jpg` | Nursery school pupils in a colourful classroom | GHANA BASIC SCHOOL - SHAMA WESTERN REGION.jpg | MPIMPIMHENE Nana Gyetuah Eric | CC BY-SA 4.0 | [Wikimedia Commons](https://commons.wikimedia.org/wiki/File:GHANA_BASIC_SCHOOL_-_SHAMA_WESTERN_REGION.jpg) |
| `level-primary.jpg` | Primary school pupils in uniform raising their hands | Alnasry basic school Kano state.jpg | Abike25 | CC BY-SA 4.0 | [Wikimedia Commons](https://commons.wikimedia.org/wiki/File:Alnasry_basic_school_Kano_state.jpg) |
| `level-jss.jpg` | Secondary school students in a classroom | A classroom with students at the College of Medicine, FUASK.jpg | Kambai Akau | CC BY-SA 4.0 | [Wikimedia Commons](https://commons.wikimedia.org/wiki/File:A_classroom_with_students_at_the_College_of_Medicine,_FUASK.jpg) |
| `level-sss.jpg` | Senior secondary students working in a science laboratory | A physics teacher.jpg | Oni Idowu | CC BY-SA 4.0 | [Wikimedia Commons](https://commons.wikimedia.org/wiki/File:A_physics_teacher.jpg) |
| `portal-admin.jpg` | School administrator working on a laptop | A training session in a company.jpg | Chibuezepaul | CC BY-SA 4.0 | [Wikimedia Commons](https://commons.wikimedia.org/wiki/File:A_training_session_in_a_company.jpg) |
| `portal-teacher.jpg` | Teacher explaining a lesson to students | African teacher.jpg | Ekow Ackerson | CC BY-SA 4.0 | [Wikimedia Commons](https://commons.wikimedia.org/wiki/File:African_teacher.jpg) |
| `portal-student.jpg` | Student studying with books and a laptop | A group of African students working in the lab.jpg | Excelz | CC BY-SA 4.0 | [Wikimedia Commons](https://commons.wikimedia.org/wiki/File:A_group_of_African_students_working_in_the_lab.jpg) |
| `portal-parent.jpg` | Parents with their children at home | A child’s happiness is education.jpg | Abraham Torji | CC BY-SA 4.0 | [Wikimedia Commons](https://commons.wikimedia.org/wiki/File:A_child%E2%80%99s_happiness_is_education.jpg) |
| `about-school.jpg` | School pupils in Nigeria | Akinorun Grammar School Students.jpg | Ogundele1 | CC BY-SA 4.0 | [Wikimedia Commons](https://commons.wikimedia.org/wiki/File:Akinorun_Grammar_School_Students.jpg) |
| `gallery-graduation.jpg` | Graduating students celebrating | Abubakar Siddiq Islamic Foundation First Qur'anic Graduation 04.jpg | AB-Babayo | CC BY-SA 4.0 | [Wikimedia Commons](https://commons.wikimedia.org/wiki/File:Abubakar_Siddiq_Islamic_Foundation_First_Qur%27anic_Graduation_04.jpg) |
| `gallery-sports.jpg` | School children playing football | African children playing.jpg | Rnyakim | CC BY-SA 4.0 | [Wikimedia Commons](https://commons.wikimedia.org/wiki/File:African_children_playing.jpg) |
| `gallery-library.jpg` | Students reading in a school library | A student reading from a laptop.jpg | Jaokov | CC BY-SA 4.0 | [Wikimedia Commons](https://commons.wikimedia.org/wiki/File:A_student_reading_from_a_laptop.jpg) |
| `gallery-arts.jpg` | Children painting in an art class | Ghanaian Art teacher.jpg | Amuzujoe | CC BY-SA 4.0 | [Wikimedia Commons](https://commons.wikimedia.org/wiki/File:Ghanaian_Art_teacher.jpg) |
| `news-science.jpg` | Students conducting a science experiment | A group of African students working in the lab.jpg | Excelz | CC BY-SA 4.0 | [Wikimedia Commons](https://commons.wikimedia.org/wiki/File:A_group_of_African_students_working_in_the_lab.jpg) |
| `news-ict.jpg` | Students learning with computers | A corp member and his students final picture.jpg | Dejazzeez | CC BY-SA 4.0 | [Wikimedia Commons](https://commons.wikimedia.org/wiki/File:A_corp_member_and_his_students_final_picture.jpg) |
| `news-reading.jpg` | Students reading in the Federal Government Boys College Abuja library | Federal Government Boys College Abuja Library 2.jpg | Oby Ezeilo | CC BY 4.0 | [Wikimedia Commons](https://commons.wikimedia.org/wiki/File:Federal_Government_Boys_College_Abuja_Library_2.jpg) |
| `news-exam-prep.jpg` | Student revising with notes | A females student writing examination.jpg | Ramma isa danladi | CC BY-SA 4.0 | [Wikimedia Commons](https://commons.wikimedia.org/wiki/File:A_females_student_writing_examination.jpg) |

> Attribution: CC BY and CC BY-SA licences require credit to the creator. Keep this file with the project when redistributing.

_## Image-to-Content Mapping System

- **Level-to-Image Map**: Every level has a mapped image set with exact age bands and search keywords. See `src/content/image-manifest.json` for the full manifest.
- **Section-to-Image Map**: Every section of the platform has a mapped image description and search keywords. See `src/content/image-manifest.json` for the full manifest.
- **School Upload Override**: Each school can replace any mapped image from the Website CMS (uploads to R2 under `schools/{school_id}/gallery/`). Require a tag per image (level, section, caption, alt text). Enforce: file type/size validation, auto-optimisation, required alt text, face-consent checkbox ("I confirm we have parental consent to publish images of minors"). If no upload exists, fall back to the curated default for that level.
Generated by `pnpm images:fetch` on 2026-12-20. 20 of 20 images available._
