import type {
  AcademicYearBE,
  AcademicYearOption,
  CurriculumRecord,
  CurriculumYearProfile,
  FacultyRecord,
  FacultyYearSummary,
  IndicatorDefinition,
  UniversityYearSummary,
} from '../types/curriculum';

export const DEMO_DATA_BANNER_TEXT = 'ข้อมูลตัวอย่าง — ยังไม่ได้เชื่อมต่อแหล่งข้อมูลจริง';

export const ACADEMIC_YEARS: AcademicYearOption[] = [
  {
    year: 2569,
    labelTh: 'ปีการศึกษา 2569',
    lifecycleDemoNote: 'สถานะตัวอย่าง: เปิดรับข้อมูล (Demo)',
  },
  {
    year: 2568,
    labelTh: 'ปีการศึกษา 2568',
    lifecycleDemoNote: 'สถานะตัวอย่าง: ปิดปีการศึกษาแล้ว (Demo)',
  },
  {
    year: 2567,
    labelTh: 'ปีการศึกษา 2567',
    lifecycleDemoNote: 'สถานะตัวอย่าง: ปิดปีการศึกษาแล้ว (Demo)',
  },
];

export const FACULTIES: FacultyRecord[] = [
  {
    id: 'FAC-SCI',
    code: 'FAC-SCI',
    nameTh: 'คณะวิทยาศาสตร์และเทคโนโลยีประยุกต์',
    nameEn: 'Faculty of Applied Science & Technology (Demo)',
    shortNameTh: 'วิทย์ฯ ประยุกต์',
  },
  {
    id: 'FAC-BUS',
    code: 'FAC-BUS',
    nameTh: 'คณะบริหารธุรกิจดิจิทัล',
    nameEn: 'Faculty of Digital Business Administration (Demo)',
    shortNameTh: 'บริหารธุรกิจดิจิทัล',
  },
  {
    id: 'FAC-ENG',
    code: 'FAC-ENG',
    nameTh: 'คณะวิศวกรรมศาสตร์และนวัตกรรม',
    nameEn: 'Faculty of Engineering & Innovation (Demo)',
    shortNameTh: 'วิศวกรรมฯ และนวัตกรรม',
  },
];

export const CURRICULA: CurriculumRecord[] = [
  {
    id: 'SCI-DS-01',
    code: 'SCI-DS-01',
    facultyId: 'FAC-SCI',
    nameTh: 'วท.บ. วิทยาการข้อมูลและการวิเคราะห์เชิงประยุกต์',
    nameEn: 'B.Sc. Applied Data Science & Analytics (Demo)',
    degreeLevelTh: 'ปริญญาตรี',
    statusNoteTh: 'หลักสูตรตัวอย่าง — เปิดสอนปกติ',
  },
  {
    id: 'SCI-BIO-02',
    code: 'SCI-BIO-02',
    facultyId: 'FAC-SCI',
    nameTh: 'วท.บ. เทคโนโลยีชีวภาพอุตสาหกรรม',
    nameEn: 'B.Sc. Industrial Biotechnology (Demo)',
    degreeLevelTh: 'ปริญญาตรี',
    statusNoteTh: 'หลักสูตรตัวอย่าง — ปรับปรุงหลักสูตร',
  },
  {
    id: 'SCI-CHEM-03',
    code: 'SCI-CHEM-03',
    facultyId: 'FAC-SCI',
    nameTh: 'วท.ม. เคมีวิเคราะห์เพื่อสิ่งแวดล้อม',
    nameEn: 'M.Sc. Environmental Analytical Chemistry (Demo)',
    degreeLevelTh: 'ปริญญาโท',
    statusNoteTh: 'หลักสูตรตัวอย่าง — ระดับบัณฑิตศึกษา',
  },
  {
    id: 'BUS-FIN-01',
    code: 'BUS-FIN-01',
    facultyId: 'FAC-BUS',
    nameTh: 'บธ.บ. การเงินดิจิทัลและการบริหารความเสี่ยง',
    nameEn: 'B.B.A. Digital Finance & Risk Management (Demo)',
    degreeLevelTh: 'ปริญญาตรี',
    statusNoteTh: 'หลักสูตรตัวอย่าง — เปิดสอนปกติ',
  },
  {
    id: 'BUS-MKT-02',
    code: 'BUS-MKT-02',
    facultyId: 'FAC-BUS',
    nameTh: 'บธ.บ. การตลาดเชิงกลยุทธ์และพาณิชย์อิเล็กทรอนิกส์',
    nameEn: 'B.B.A. Strategic Marketing & E-Commerce (Demo)',
    degreeLevelTh: 'ปริญญาตรี',
    statusNoteTh: 'หลักสูตรตัวอย่าง — เปิดสอนปกติ',
  },
  {
    id: 'ENG-ROB-01',
    code: 'ENG-ROB-01',
    facultyId: 'FAC-ENG',
    nameTh: 'วศ.บ. วิศวกรรมหุ่นยนต์และระบบอัตโนมัติ',
    nameEn: 'B.Eng. Robotics & Automation Engineering (Demo)',
    degreeLevelTh: 'ปริญญาตรี',
    statusNoteTh: 'หลักสูตรตัวอย่าง — เปิดสอนปกติ',
  },
  {
    id: 'ENG-ENV-02',
    code: 'ENG-ENV-02',
    facultyId: 'FAC-ENG',
    nameTh: 'วศ.ม. วิศวกรรมพลังงานสะอาดและความยั่งยืน',
    nameEn: 'M.Eng. Clean Energy & Sustainability (Demo)',
    degreeLevelTh: 'ปริญญาโท',
    statusNoteTh: 'หลักสูตรตัวอย่าง — หลักสูตรเปิดใหม่',
  },
];

export const INDICATORS: IndicatorDefinition[] = [
  {
    id: 'IND-01',
    code: 'IND-01',
    nameTh: 'สัดส่วนอาจารย์ประจำหลักสูตรคุณวุฒิปริญญาเอก',
    nameEn: 'Doctoral Degree Faculty Ratio',
    categoryTh: 'ศักยภาพอาจารย์',
    dataType: 'percentage',
    unitTh: '%',
    applicableLevels: ['university', 'faculty', 'curriculum'],
    descriptionTh: 'ร้อยละของอาจารย์ประจำที่มีคุณวุฒิระดับปริญญาเอก (นิยามตัวอย่าง)',
    chartMaxReference: 100,
  },
  {
    id: 'IND-02',
    code: 'IND-02',
    nameTh: 'สัดส่วนอาจารย์ดำรงตำแหน่งทางวิชาการ',
    nameEn: 'Academic Title Holder Ratio',
    categoryTh: 'ศักยภาพอาจารย์',
    dataType: 'percentage',
    unitTh: '%',
    applicableLevels: ['university', 'faculty', 'curriculum'],
    descriptionTh: 'ร้อยละของอาจารย์ที่ดำรงตำแหน่ง ผศ. รศ. หรือ ศ. (นิยามตัวอย่าง)',
    chartMaxReference: 100,
  },
  {
    id: 'IND-03',
    code: 'IND-03',
    nameTh: 'จำนวนผลงานทางวิชาการและงานวิจัยที่ตีพิมพ์',
    nameEn: 'Published Academic & Research Works',
    categoryTh: 'ผลงานวิชาการ',
    dataType: 'count',
    unitTh: 'เรื่อง',
    applicableLevels: ['university', 'faculty', 'curriculum'],
    descriptionTh: 'จำนวนผลงานตีพิมพ์ในวารสารและงานประชุมวิชาการ (นิยามตัวอย่าง)',
    chartMaxReference: 60,
  },
  {
    id: 'IND-04',
    code: 'IND-04',
    nameTh: 'อัตราการคงอยู่ของนักศึกษาชั้นปีที่ 1',
    nameEn: 'First-Year Student Retention Rate',
    categoryTh: 'นักศึกษาและบัณฑิต',
    dataType: 'percentage',
    unitTh: '%',
    applicableLevels: ['university', 'faculty', 'curriculum'],
    descriptionTh: 'ร้อยละของนักศึกษาชั้นปีที่ 1 ที่ยังคงสถานภาพการศึกษา (นิยามตัวอย่าง)',
    chartMaxReference: 100,
  },
  {
    id: 'IND-05',
    code: 'IND-05',
    nameTh: 'คะแนนความพึงพอใจของผู้ใช้บัณฑิต',
    nameEn: 'Employer Satisfaction Score',
    categoryTh: 'ผลลัพธ์บัณฑิต',
    dataType: 'score',
    unitTh: 'คะแนน (เต็ม 5)',
    applicableLevels: ['university', 'faculty', 'curriculum'],
    descriptionTh: 'คะแนนเฉลี่ยจากการสำรวจความพึงพอใจผู้ใช้บัณฑิต (นิยามตัวอย่าง)',
    chartMaxReference: 5,
  },
  {
    id: 'IND-06',
    code: 'IND-06',
    nameTh: 'ระดับผลการประเมินมาตรฐานหลักสูตรภายใน',
    nameEn: 'Internal Curriculum Standard Rating',
    categoryTh: 'การประกันคุณภาพ',
    dataType: 'quality_level',
    unitTh: 'ระดับ',
    applicableLevels: ['university', 'faculty', 'curriculum'],
    descriptionTh: 'ผลประเมินเชิงคุณภาพตามเกณฑ์มาตรฐานภายใน (นิยามตัวอย่าง)',
  },
];

/**
 * IMPORTANT (Module 1 Rule):
 * University-level summaries are explicitly defined as independent sample records.
 * They are NOT calculated by summing or averaging faculty or curriculum figures.
 */
export const UNIVERSITY_YEAR_SUMMARIES: Record<AcademicYearBE, UniversityYearSummary> = {
  2569: {
    year: 2569,
    facultyCount: 3,
    curriculumCount: 7,
    instructorCount: 168,
    studentCount: 3420,
    independentFigureNoteTh:
      'ตัวเลขสรุประดับมหาวิทยาลัยเป็นค่าตัวอย่างอิสระ (ไม่ได้คำนวณรวมจากคณะหรือหลักสูตร เนื่องจากนโยบายการรวมผลอยู่ระหว่างการพิจารณา)',
    statusSummary: {
      available: 26,
      zero: 3,
      missing: 5,
      pending: 4,
      not_applicable: 4,
    },
    indicatorMeasurements: [
      {
        indicatorId: 'IND-01',
        actual: 54.2,
        target: 60.0,
        status: 'available',
        sourceLabelTh: 'ชุดข้อมูลตัวอย่างระดับมหาวิทยาลัย (demo_univ_2569.xlsx)',
        updatedAtTh: '12 ธ.ค. 2569',
      },
      {
        indicatorId: 'IND-02',
        actual: 46.8,
        target: 50.0,
        status: 'available',
        sourceLabelTh: 'ชุดข้อมูลตัวอย่างระดับมหาวิทยาลัย (demo_univ_2569.xlsx)',
        updatedAtTh: '12 ธ.ค. 2569',
      },
      {
        indicatorId: 'IND-03',
        actual: 214,
        target: 240,
        status: 'available',
        sourceLabelTh: 'ชุดข้อมูลผลงานวิชาการตัวอย่าง (demo_pub_2569.csv)',
        updatedAtTh: '10 ธ.ค. 2569',
      },
      {
        indicatorId: 'IND-04',
        actual: 91.4,
        target: 90.0,
        status: 'available',
        sourceLabelTh: 'ชุดข้อมูลทะเบียนนักศึกษาตัวอย่าง (demo_std_2569.csv)',
        updatedAtTh: '08 ธ.ค. 2569',
      },
      {
        indicatorId: 'IND-05',
        actual: null,
        target: 4.2,
        status: 'pending',
        sourceLabelTh: 'อยู่ระหว่างรวบรวมแบบสำรวจ (Demo)',
        updatedAtTh: '05 ธ.ค. 2569',
        noteTh: 'รอผลสรุปแบบสำรวจผู้ใช้บัณฑิตรอบปีการศึกษา 2569',
      },
      {
        indicatorId: 'IND-06',
        actual: 'ดีมาก (ตัวอย่าง)',
        target: null,
        status: 'available',
        sourceLabelTh: 'ชุดข้อมูลประกันคุณภาพตัวอย่าง (demo_qa_2569.xlsx)',
        updatedAtTh: '01 ธ.ค. 2569',
        noteTh: 'ระดับมหาวิทยาลัยไม่ได้กำหนดเป้าหมายเฉพาะสำหรับตัวชี้วัดนี้',
      },
    ],
    facultyCompletenessPreview: [
      { facultyId: 'FAC-SCI', reportedPercent: 86, labelTh: '86% มีข้อมูล/ยืนยันแล้ว (ตัวอย่าง)' },
      { facultyId: 'FAC-BUS', reportedPercent: 78, labelTh: '78% มีข้อมูล/ยืนยันแล้ว (ตัวอย่าง)' },
      { facultyId: 'FAC-ENG', reportedPercent: 72, labelTh: '72% มีข้อมูล/ยืนยันแล้ว (ตัวอย่าง)' },
    ],
    lastUpdatedTh: '12 ธ.ค. 2569 (ข้อมูลตัวอย่าง)',
  },
  2568: {
    year: 2568,
    facultyCount: 3,
    curriculumCount: 7,
    instructorCount: 162,
    studentCount: 3290,
    independentFigureNoteTh:
      'ตัวเลขสรุประดับมหาวิทยาลัยเป็นค่าตัวอย่างอิสระสำหรับปีการศึกษา 2568 (ไม่ได้คำนวณรวมจากระดับหลักสูตร)',
    statusSummary: {
      available: 31,
      zero: 2,
      missing: 3,
      pending: 1,
      not_applicable: 5,
    },
    indicatorMeasurements: [
      {
        indicatorId: 'IND-01',
        actual: 51.5,
        target: 55.0,
        status: 'available',
        sourceLabelTh: 'ชุดข้อมูลตัวอย่างระดับมหาวิทยาลัย (demo_univ_2568.xlsx)',
        updatedAtTh: '20 ก.ย. 2568',
      },
      {
        indicatorId: 'IND-02',
        actual: 44.0,
        target: 45.0,
        status: 'available',
        sourceLabelTh: 'ชุดข้อมูลตัวอย่างระดับมหาวิทยาลัย (demo_univ_2568.xlsx)',
        updatedAtTh: '20 ก.ย. 2568',
      },
      {
        indicatorId: 'IND-03',
        actual: 198,
        target: 210,
        status: 'available',
        sourceLabelTh: 'ชุดข้อมูลผลงานวิชาการตัวอย่าง (demo_pub_2568.csv)',
        updatedAtTh: '18 ก.ย. 2568',
      },
      {
        indicatorId: 'IND-04',
        actual: 89.8,
        target: 88.0,
        status: 'available',
        sourceLabelTh: 'ชุดข้อมูลทะเบียนนักศึกษาตัวอย่าง (demo_std_2568.csv)',
        updatedAtTh: '15 ก.ย. 2568',
      },
      {
        indicatorId: 'IND-05',
        actual: 4.32,
        target: 4.15,
        status: 'available',
        sourceLabelTh: 'ชุดข้อมูลผลสำรวจตัวอย่าง (demo_emp_2568.csv)',
        updatedAtTh: '14 ก.ย. 2568',
      },
      {
        indicatorId: 'IND-06',
        actual: 'ดี (ตัวอย่าง)',
        target: 'ดี',
        status: 'available',
        sourceLabelTh: 'ชุดข้อมูลประกันคุณภาพตัวอย่าง (demo_qa_2568.xlsx)',
        updatedAtTh: '10 ก.ย. 2568',
      },
    ],
    facultyCompletenessPreview: [
      { facultyId: 'FAC-SCI', reportedPercent: 94, labelTh: '94% มีข้อมูล/ยืนยันแล้ว (ตัวอย่าง)' },
      { facultyId: 'FAC-BUS', reportedPercent: 89, labelTh: '89% มีข้อมูล/ยืนยันแล้ว (ตัวอย่าง)' },
      { facultyId: 'FAC-ENG', reportedPercent: 84, labelTh: '84% มีข้อมูล/ยืนยันแล้ว (ตัวอย่าง)' },
    ],
    lastUpdatedTh: '20 ก.ย. 2568 (ข้อมูลตัวอย่าง)',
  },
  2567: {
    year: 2567,
    facultyCount: 3,
    curriculumCount: 6,
    instructorCount: 155,
    studentCount: 3115,
    independentFigureNoteTh:
      'ตัวเลขสรุประดับมหาวิทยาลัยเป็นค่าตัวอย่างอิสระสำหรับปีการศึกษา 2567 (ไม่ได้คำนวณรวมจากระดับหลักสูตร)',
    statusSummary: {
      available: 29,
      zero: 2,
      missing: 4,
      pending: 0,
      not_applicable: 7,
    },
    indicatorMeasurements: [
      {
        indicatorId: 'IND-01',
        actual: 48.8,
        target: 50.0,
        status: 'available',
        sourceLabelTh: 'ชุดข้อมูลตัวอย่างระดับมหาวิทยาลัย (demo_univ_2567.xlsx)',
        updatedAtTh: '25 ก.ย. 2567',
      },
      {
        indicatorId: 'IND-02',
        actual: 41.2,
        target: 42.0,
        status: 'available',
        sourceLabelTh: 'ชุดข้อมูลตัวอย่างระดับมหาวิทยาลัย (demo_univ_2567.xlsx)',
        updatedAtTh: '25 ก.ย. 2567',
      },
      {
        indicatorId: 'IND-03',
        actual: 176,
        target: 185,
        status: 'available',
        sourceLabelTh: 'ชุดข้อมูลผลงานวิชาการตัวอย่าง (demo_pub_2567.csv)',
        updatedAtTh: '22 ก.ย. 2567',
      },
      {
        indicatorId: 'IND-04',
        actual: 88.5,
        target: 87.0,
        status: 'available',
        sourceLabelTh: 'ชุดข้อมูลทะเบียนนักศึกษาตัวอย่าง (demo_std_2567.csv)',
        updatedAtTh: '19 ก.ย. 2567',
      },
      {
        indicatorId: 'IND-05',
        actual: 4.18,
        target: 4.1,
        status: 'available',
        sourceLabelTh: 'ชุดข้อมูลผลสำรวจตัวอย่าง (demo_emp_2567.csv)',
        updatedAtTh: '16 ก.ย. 2567',
      },
      {
        indicatorId: 'IND-06',
        actual: null,
        target: null,
        status: 'missing',
        sourceLabelTh: 'ไม่มีข้อมูลบันทึกในปี 2567 (Demo)',
        updatedAtTh: '—',
        noteTh: 'ยังไม่พบไฟล์สรุประดับมหาวิทยาลัยสำหรับตัวชี้วัดนี้',
      },
    ],
    facultyCompletenessPreview: [
      { facultyId: 'FAC-SCI', reportedPercent: 90, labelTh: '90% มีข้อมูล/ยืนยันแล้ว (ตัวอย่าง)' },
      { facultyId: 'FAC-BUS', reportedPercent: 85, labelTh: '85% มีข้อมูล/ยืนยันแล้ว (ตัวอย่าง)' },
      { facultyId: 'FAC-ENG', reportedPercent: 80, labelTh: '80% มีข้อมูล/ยืนยันแล้ว (ตัวอย่าง)' },
    ],
    lastUpdatedTh: '25 ก.ย. 2567 (ข้อมูลตัวอย่าง)',
  },
};

/**
 * IMPORTANT (Module 1 Rule):
 * Faculty-level summaries are explicitly independent sample figures.
 */
export const FACULTY_YEAR_SUMMARIES: FacultyYearSummary[] = [
  // FAC-SCI
  {
    facultyId: 'FAC-SCI',
    year: 2569,
    curriculumCount: 3,
    instructorCount: 64,
    studentCount: 1180,
    completeIndicatorsCount: 5,
    totalIndicatorsCount: 6,
    independentFigureNoteTh:
      'ตัวเลขระดับคณะเป็นข้อมูลตัวอย่างอิสระสำหรับคณะวิทยาศาสตร์ฯ ไม่ได้คำนวณรวมจากผลของหลักสูตร',
    statusSummary: { available: 12, zero: 1, missing: 2, pending: 2, not_applicable: 1 },
    indicatorMeasurements: [
      { indicatorId: 'IND-01', actual: 68.5, target: 70.0, status: 'available', sourceLabelTh: 'demo_fac_sci_2569.xlsx', updatedAtTh: '11 ธ.ค. 2569' },
      { indicatorId: 'IND-02', actual: 56.2, target: 55.0, status: 'available', sourceLabelTh: 'demo_fac_sci_2569.xlsx', updatedAtTh: '11 ธ.ค. 2569' },
      { indicatorId: 'IND-03', actual: 94, target: 100, status: 'available', sourceLabelTh: 'demo_pub_sci_2569.csv', updatedAtTh: '10 ธ.ค. 2569' },
      { indicatorId: 'IND-04', actual: 92.0, target: 90.0, status: 'available', sourceLabelTh: 'demo_std_sci_2569.csv', updatedAtTh: '09 ธ.ค. 2569' },
      { indicatorId: 'IND-05', actual: null, target: 4.3, status: 'pending', sourceLabelTh: 'รอรวบรวมผลสำรวจ (Demo)', updatedAtTh: '05 ธ.ค. 2569' },
      { indicatorId: 'IND-06', actual: 'ดีมาก (ตัวอย่าง)', target: 'ดีมาก', status: 'available', sourceLabelTh: 'demo_qa_sci_2569.xlsx', updatedAtTh: '02 ธ.ค. 2569' },
    ],
    lastUpdatedTh: '11 ธ.ค. 2569 (ข้อมูลตัวอย่าง)',
  },
  {
    facultyId: 'FAC-SCI',
    year: 2568,
    curriculumCount: 3,
    instructorCount: 61,
    studentCount: 1135,
    completeIndicatorsCount: 6,
    totalIndicatorsCount: 6,
    independentFigureNoteTh: 'ตัวเลขระดับคณะเป็นข้อมูลตัวอย่างอิสระสำหรับปีการศึกษา 2568',
    statusSummary: { available: 14, zero: 1, missing: 1, pending: 0, not_applicable: 2 },
    indicatorMeasurements: [
      { indicatorId: 'IND-01', actual: 65.0, target: 65.0, status: 'available', sourceLabelTh: 'demo_fac_sci_2568.xlsx', updatedAtTh: '18 ก.ย. 2568' },
      { indicatorId: 'IND-02', actual: 52.5, target: 50.0, status: 'available', sourceLabelTh: 'demo_fac_sci_2568.xlsx', updatedAtTh: '18 ก.ย. 2568' },
      { indicatorId: 'IND-03', actual: 86, target: 90, status: 'available', sourceLabelTh: 'demo_pub_sci_2568.csv', updatedAtTh: '16 ก.ย. 2568' },
      { indicatorId: 'IND-04', actual: 90.4, target: 88.0, status: 'available', sourceLabelTh: 'demo_std_sci_2568.csv', updatedAtTh: '14 ก.ย. 2568' },
      { indicatorId: 'IND-05', actual: 4.41, target: 4.2, status: 'available', sourceLabelTh: 'demo_emp_sci_2568.csv', updatedAtTh: '12 ก.ย. 2568' },
      { indicatorId: 'IND-06', actual: 'ดีมาก (ตัวอย่าง)', target: 'ดี', status: 'available', sourceLabelTh: 'demo_qa_sci_2568.xlsx', updatedAtTh: '10 ก.ย. 2568' },
    ],
    lastUpdatedTh: '18 ก.ย. 2568 (ข้อมูลตัวอย่าง)',
  },
  {
    facultyId: 'FAC-SCI',
    year: 2567,
    curriculumCount: 3,
    instructorCount: 59,
    studentCount: 1090,
    completeIndicatorsCount: 5,
    totalIndicatorsCount: 6,
    independentFigureNoteTh: 'ตัวเลขระดับคณะเป็นข้อมูลตัวอย่างอิสระสำหรับปีการศึกษา 2567',
    statusSummary: { available: 13, zero: 1, missing: 2, pending: 0, not_applicable: 2 },
    indicatorMeasurements: [
      { indicatorId: 'IND-01', actual: 62.1, target: 60.0, status: 'available', sourceLabelTh: 'demo_fac_sci_2567.xlsx', updatedAtTh: '20 ก.ย. 2567' },
      { indicatorId: 'IND-02', actual: 49.0, target: 48.0, status: 'available', sourceLabelTh: 'demo_fac_sci_2567.xlsx', updatedAtTh: '20 ก.ย. 2567' },
      { indicatorId: 'IND-03', actual: 78, target: 80, status: 'available', sourceLabelTh: 'demo_pub_sci_2567.csv', updatedAtTh: '18 ก.ย. 2567' },
      { indicatorId: 'IND-04', actual: 89.2, target: 88.0, status: 'available', sourceLabelTh: 'demo_std_sci_2567.csv', updatedAtTh: '15 ก.ย. 2567' },
      { indicatorId: 'IND-05', actual: 4.28, target: 4.1, status: 'available', sourceLabelTh: 'demo_emp_sci_2567.csv', updatedAtTh: '12 ก.ย. 2567' },
      { indicatorId: 'IND-06', actual: null, target: null, status: 'missing', sourceLabelTh: 'ไม่พบข้อมูล (Demo)', updatedAtTh: '—' },
    ],
    lastUpdatedTh: '20 ก.ย. 2567 (ข้อมูลตัวอย่าง)',
  },

  // FAC-BUS
  {
    facultyId: 'FAC-BUS',
    year: 2569,
    curriculumCount: 2,
    instructorCount: 48,
    studentCount: 1390,
    completeIndicatorsCount: 4,
    totalIndicatorsCount: 6,
    independentFigureNoteTh:
      'ตัวเลขระดับคณะเป็นข้อมูลตัวอย่างอิสระสำหรับคณะบริหารธุรกิจดิจิทัล ไม่ได้คำนวณรวมจากผลของหลักสูตร',
    statusSummary: { available: 7, zero: 1, missing: 2, pending: 1, not_applicable: 1 },
    indicatorMeasurements: [
      { indicatorId: 'IND-01', actual: 41.0, target: 45.0, status: 'available', sourceLabelTh: 'demo_fac_bus_2569.xlsx', updatedAtTh: '10 ธ.ค. 2569' },
      { indicatorId: 'IND-02', actual: 38.5, target: 40.0, status: 'available', sourceLabelTh: 'demo_fac_bus_2569.xlsx', updatedAtTh: '10 ธ.ค. 2569' },
      { indicatorId: 'IND-03', actual: 52, target: 60, status: 'available', sourceLabelTh: 'demo_pub_bus_2569.csv', updatedAtTh: '09 ธ.ค. 2569' },
      { indicatorId: 'IND-04', actual: 93.1, target: 90.0, status: 'available', sourceLabelTh: 'demo_std_bus_2569.csv', updatedAtTh: '08 ธ.ค. 2569' },
      { indicatorId: 'IND-05', actual: null, target: null, status: 'missing', sourceLabelTh: 'ยังไม่ได้นำเข้าข้อมูล (Demo)', updatedAtTh: '—' },
      { indicatorId: 'IND-06', actual: null, target: 'ดี', status: 'pending', sourceLabelTh: 'รอคณะกรรมการยืนยัน (Demo)', updatedAtTh: '04 ธ.ค. 2569' },
    ],
    lastUpdatedTh: '10 ธ.ค. 2569 (ข้อมูลตัวอย่าง)',
  },
  {
    facultyId: 'FAC-BUS',
    year: 2568,
    curriculumCount: 2,
    instructorCount: 46,
    studentCount: 1320,
    completeIndicatorsCount: 5,
    totalIndicatorsCount: 6,
    independentFigureNoteTh: 'ตัวเลขระดับคณะเป็นข้อมูลตัวอย่างอิสระสำหรับปีการศึกษา 2568',
    statusSummary: { available: 9, zero: 0, missing: 1, pending: 1, not_applicable: 1 },
    indicatorMeasurements: [
      { indicatorId: 'IND-01', actual: 39.2, target: 42.0, status: 'available', sourceLabelTh: 'demo_fac_bus_2568.xlsx', updatedAtTh: '17 ก.ย. 2568' },
      { indicatorId: 'IND-02', actual: 36.0, target: 38.0, status: 'available', sourceLabelTh: 'demo_fac_bus_2568.xlsx', updatedAtTh: '17 ก.ย. 2568' },
      { indicatorId: 'IND-03', actual: 48, target: 55, status: 'available', sourceLabelTh: 'demo_pub_bus_2568.csv', updatedAtTh: '15 ก.ย. 2568' },
      { indicatorId: 'IND-04', actual: 91.5, target: 89.0, status: 'available', sourceLabelTh: 'demo_std_bus_2568.csv', updatedAtTh: '14 ก.ย. 2568' },
      { indicatorId: 'IND-05', actual: 4.25, target: 4.1, status: 'available', sourceLabelTh: 'demo_emp_bus_2568.csv', updatedAtTh: '12 ก.ย. 2568' },
      { indicatorId: 'IND-06', actual: 'ดี (ตัวอย่าง)', target: 'ดี', status: 'available', sourceLabelTh: 'demo_qa_bus_2568.xlsx', updatedAtTh: '10 ก.ย. 2568' },
    ],
    lastUpdatedTh: '17 ก.ย. 2568 (ข้อมูลตัวอย่าง)',
  },
  {
    facultyId: 'FAC-BUS',
    year: 2567,
    curriculumCount: 2,
    instructorCount: 44,
    studentCount: 1240,
    completeIndicatorsCount: 5,
    totalIndicatorsCount: 6,
    independentFigureNoteTh: 'ตัวเลขระดับคณะเป็นข้อมูลตัวอย่างอิสระสำหรับปีการศึกษา 2567',
    statusSummary: { available: 8, zero: 1, missing: 1, pending: 0, not_applicable: 2 },
    indicatorMeasurements: [
      { indicatorId: 'IND-01', actual: 36.4, target: 40.0, status: 'available', sourceLabelTh: 'demo_fac_bus_2567.xlsx', updatedAtTh: '19 ก.ย. 2567' },
      { indicatorId: 'IND-02', actual: 34.1, target: 35.0, status: 'available', sourceLabelTh: 'demo_fac_bus_2567.xlsx', updatedAtTh: '19 ก.ย. 2567' },
      { indicatorId: 'IND-03', actual: 42, target: 50, status: 'available', sourceLabelTh: 'demo_pub_bus_2567.csv', updatedAtTh: '17 ก.ย. 2567' },
      { indicatorId: 'IND-04', actual: 89.9, target: 88.0, status: 'available', sourceLabelTh: 'demo_std_bus_2567.csv', updatedAtTh: '15 ก.ย. 2567' },
      { indicatorId: 'IND-05', actual: 4.12, target: 4.0, status: 'available', sourceLabelTh: 'demo_emp_bus_2567.csv', updatedAtTh: '13 ก.ย. 2567' },
      { indicatorId: 'IND-06', actual: null, target: null, status: 'missing', sourceLabelTh: 'ไม่พบข้อมูล (Demo)', updatedAtTh: '—' },
    ],
    lastUpdatedTh: '19 ก.ย. 2567 (ข้อมูลตัวอย่าง)',
  },

  // FAC-ENG
  {
    facultyId: 'FAC-ENG',
    year: 2569,
    curriculumCount: 2,
    instructorCount: 56,
    studentCount: 850,
    completeIndicatorsCount: 4,
    totalIndicatorsCount: 6,
    independentFigureNoteTh:
      'ตัวเลขระดับคณะเป็นข้อมูลตัวอย่างอิสระสำหรับคณะวิศวกรรมศาสตร์ฯ ไม่ได้คำนวณรวมจากผลของหลักสูตร',
    statusSummary: { available: 7, zero: 1, missing: 1, pending: 1, not_applicable: 2 },
    indicatorMeasurements: [
      { indicatorId: 'IND-01', actual: 55.4, target: 60.0, status: 'available', sourceLabelTh: 'demo_fac_eng_2569.xlsx', updatedAtTh: '11 ธ.ค. 2569' },
      { indicatorId: 'IND-02', actual: 48.2, target: 50.0, status: 'available', sourceLabelTh: 'demo_fac_eng_2569.xlsx', updatedAtTh: '11 ธ.ค. 2569' },
      { indicatorId: 'IND-03', actual: 68, target: 80, status: 'available', sourceLabelTh: 'demo_pub_eng_2569.csv', updatedAtTh: '09 ธ.ค. 2569' },
      { indicatorId: 'IND-04', actual: 88.6, target: 90.0, status: 'available', sourceLabelTh: 'demo_std_eng_2569.csv', updatedAtTh: '07 ธ.ค. 2569' },
      { indicatorId: 'IND-05', actual: null, target: 4.2, status: 'pending', sourceLabelTh: 'อยู่ระหว่างประมวลผล (Demo)', updatedAtTh: '04 ธ.ค. 2569' },
      { indicatorId: 'IND-06', actual: 'ดี (ตัวอย่าง)', target: null, status: 'available', sourceLabelTh: 'demo_qa_eng_2569.xlsx', updatedAtTh: '02 ธ.ค. 2569' },
    ],
    lastUpdatedTh: '11 ธ.ค. 2569 (ข้อมูลตัวอย่าง)',
  },
  {
    facultyId: 'FAC-ENG',
    year: 2568,
    curriculumCount: 2,
    instructorCount: 55,
    studentCount: 835,
    completeIndicatorsCount: 5,
    totalIndicatorsCount: 6,
    independentFigureNoteTh: 'ตัวเลขระดับคณะเป็นข้อมูลตัวอย่างอิสระสำหรับปีการศึกษา 2568',
    statusSummary: { available: 8, zero: 1, missing: 1, pending: 0, not_applicable: 2 },
    indicatorMeasurements: [
      { indicatorId: 'IND-01', actual: 52.7, target: 55.0, status: 'available', sourceLabelTh: 'demo_fac_eng_2568.xlsx', updatedAtTh: '16 ก.ย. 2568' },
      { indicatorId: 'IND-02', actual: 45.5, target: 46.0, status: 'available', sourceLabelTh: 'demo_fac_eng_2568.xlsx', updatedAtTh: '16 ก.ย. 2568' },
      { indicatorId: 'IND-03', actual: 64, target: 65, status: 'available', sourceLabelTh: 'demo_pub_eng_2568.csv', updatedAtTh: '15 ก.ย. 2568' },
      { indicatorId: 'IND-04', actual: 87.2, target: 88.0, status: 'available', sourceLabelTh: 'demo_std_eng_2568.csv', updatedAtTh: '13 ก.ย. 2568' },
      { indicatorId: 'IND-05', actual: 4.3, target: 4.15, status: 'available', sourceLabelTh: 'demo_emp_eng_2568.csv', updatedAtTh: '11 ก.ย. 2568' },
      { indicatorId: 'IND-06', actual: 'ดี (ตัวอย่าง)', target: 'ดี', status: 'available', sourceLabelTh: 'demo_qa_eng_2568.xlsx', updatedAtTh: '09 ก.ย. 2568' },
    ],
    lastUpdatedTh: '16 ก.ย. 2568 (ข้อมูลตัวอย่าง)',
  },
  {
    facultyId: 'FAC-ENG',
    year: 2567,
    curriculumCount: 1,
    instructorCount: 52,
    studentCount: 785,
    completeIndicatorsCount: 4,
    totalIndicatorsCount: 6,
    independentFigureNoteTh: 'ตัวเลขระดับคณะเป็นข้อมูลตัวอย่างอิสระสำหรับปีการศึกษา 2567',
    statusSummary: { available: 8, zero: 0, missing: 1, pending: 0, not_applicable: 3 },
    indicatorMeasurements: [
      { indicatorId: 'IND-01', actual: 50.0, target: 52.0, status: 'available', sourceLabelTh: 'demo_fac_eng_2567.xlsx', updatedAtTh: '21 ก.ย. 2567' },
      { indicatorId: 'IND-02', actual: 42.3, target: 44.0, status: 'available', sourceLabelTh: 'demo_fac_eng_2567.xlsx', updatedAtTh: '21 ก.ย. 2567' },
      { indicatorId: 'IND-03', actual: 56, target: 60, status: 'available', sourceLabelTh: 'demo_pub_eng_2567.csv', updatedAtTh: '19 ก.ย. 2567' },
      { indicatorId: 'IND-04', actual: 86.1, target: 86.0, status: 'available', sourceLabelTh: 'demo_std_eng_2567.csv', updatedAtTh: '17 ก.ย. 2567' },
      { indicatorId: 'IND-05', actual: 4.15, target: 4.05, status: 'available', sourceLabelTh: 'demo_emp_eng_2567.csv', updatedAtTh: '15 ก.ย. 2567' },
      { indicatorId: 'IND-06', actual: null, target: null, status: 'not_applicable', sourceLabelTh: 'ยังไม่ประเมินในรอบปี 2567 (Demo)', updatedAtTh: '—' },
    ],
    lastUpdatedTh: '21 ก.ย. 2567 (ข้อมูลตัวอย่าง)',
  },
];

function buildProfile(
  curriculumId: string,
  year: AcademicYearBE,
  config: Omit<CurriculumYearProfile, 'curriculumId' | 'year'>
): CurriculumYearProfile {
  return {
    curriculumId,
    year,
    ...config,
  };
}

/**
 * Curriculum-level sample profiles covering 2567, 2568, 2569.
 * Deliberately demonstrates:
 * - `available` (populated value)
 * - `zero` (verified actual = 0, clearly separated from missing)
 * - `missing` (actual = null, NEVER converted to 0)
 * - `pending` (awaiting review/confirmation)
 * - `not_applicable` (e.g., new curriculum with no graduating cohort or employer survey yet)
 * - `target = null` ("ไม่ระบุเป้าหมาย")
 */
export const CURRICULUM_YEAR_PROFILES: CurriculumYearProfile[] = [
  // ===================== SCI-DS-01 =====================
  buildProfile('SCI-DS-01', 2569, {
    instructorsTotal: { value: 22, status: 'available' },
    studentsTotal: { value: 460, status: 'available' },
    doctoralInstructors: { value: 16, status: 'available' },
    academicPositionInstructors: { value: 13, status: 'available' },
    academicPositionBreakdown: {
      professor: { value: 1, status: 'available' },
      associateProfessor: { value: 4, status: 'available' },
      assistantProfessor: { value: 8, status: 'available' },
      lecturer: { value: 9, status: 'available' },
    },
    studentBreakdown: {
      firstYear: { value: 128, status: 'available' },
      continuing: { value: 236, status: 'available' },
      graduatingCohort: { value: 96, status: 'available' },
    },
    publications: [
      { categoryTh: 'บทความวารสารนานาชาติ (ฐานข้อมูลสากล)', count: { value: 18, status: 'available' } },
      { categoryTh: 'บทความวารสารระดับชาติ (TCI)', count: { value: 11, status: 'available' } },
      { categoryTh: 'การประชุมวิชาการระดับนานาชาติ/ชาติ', count: { value: 9, status: 'available' } },
      { categoryTh: 'งานสร้างสรรค์ / สิทธิบัตร / อนุสิทธิบัตร', count: { value: 0, status: 'zero', noteTh: 'ตรวจสอบแล้ว — ไม่มีรายการในปี 2569' } },
    ],
    indicatorMeasurements: [
      { indicatorId: 'IND-01', actual: 72.7, target: 70.0, status: 'available', sourceLabelTh: 'demo_inst_sci_2569.xlsx', updatedAtTh: '11 ธ.ค. 2569' },
      { indicatorId: 'IND-02', actual: 59.1, target: 55.0, status: 'available', sourceLabelTh: 'demo_inst_sci_2569.xlsx', updatedAtTh: '11 ธ.ค. 2569' },
      { indicatorId: 'IND-03', actual: 38, target: 35, status: 'available', sourceLabelTh: 'demo_pub_sci_2569.csv', updatedAtTh: '10 ธ.ค. 2569' },
      { indicatorId: 'IND-04', actual: 94.5, target: 92.0, status: 'available', sourceLabelTh: 'demo_std_sci_2569.csv', updatedAtTh: '09 ธ.ค. 2569' },
      { indicatorId: 'IND-05', actual: 4.52, target: 4.3, status: 'available', sourceLabelTh: 'demo_emp_sci_2569.csv', updatedAtTh: '06 ธ.ค. 2569' },
      { indicatorId: 'IND-06', actual: 'ดีมาก (ตัวอย่าง)', target: 'ดีมาก', status: 'available', sourceLabelTh: 'demo_qa_sci_2569.xlsx', updatedAtTh: '02 ธ.ค. 2569' },
    ],
    dataSources: [
      { id: 'DS-1', categoryTh: 'ข้อมูลอาจารย์ประจำหลักสูตร', demoSourceFile: 'demo_inst_sci_2569.xlsx', importModeTh: 'Excel ตัวอย่าง (Single workbook)', updatedAtTh: '11 ธ.ค. 2569', status: 'available', noteTh: 'ข้อมูลตัวอย่างเพื่อแสดงโครงสร้างแหล่งที่มา' },
      { id: 'DS-2', categoryTh: 'ข้อมูลผลงานวิชาการและวิจัย', demoSourceFile: 'demo_pub_sci_2569.csv', importModeTh: 'CSV ตัวอย่าง (Multiple files)', updatedAtTh: '10 ธ.ค. 2569', status: 'available', noteTh: 'หมวดสิทธิบัตรมีค่าเป็น 0 ที่ตรวจสอบแล้ว' },
      { id: 'DS-3', categoryTh: 'ข้อมูลสถิตินักศึกษา', demoSourceFile: 'demo_std_sci_2569.csv', importModeTh: 'CSV ตัวอย่าง (Multiple files)', updatedAtTh: '09 ธ.ค. 2569', status: 'available', noteTh: 'จำลองการนำเข้าข้อมูลรายปีการศึกษา' },
    ],
    lastUpdatedTh: '11 ธ.ค. 2569',
  }),
  buildProfile('SCI-DS-01', 2568, {
    instructorsTotal: { value: 21, status: 'available' },
    studentsTotal: { value: 435, status: 'available' },
    doctoralInstructors: { value: 15, status: 'available' },
    academicPositionInstructors: { value: 12, status: 'available' },
    academicPositionBreakdown: {
      professor: { value: 1, status: 'available' },
      associateProfessor: { value: 3, status: 'available' },
      assistantProfessor: { value: 8, status: 'available' },
      lecturer: { value: 9, status: 'available' },
    },
    studentBreakdown: {
      firstYear: { value: 120, status: 'available' },
      continuing: { value: 225, status: 'available' },
      graduatingCohort: { value: 90, status: 'available' },
    },
    publications: [
      { categoryTh: 'บทความวารสารนานาชาติ (ฐานข้อมูลสากล)', count: { value: 15, status: 'available' } },
      { categoryTh: 'บทความวารสารระดับชาติ (TCI)', count: { value: 10, status: 'available' } },
      { categoryTh: 'การประชุมวิชาการระดับนานาชาติ/ชาติ', count: { value: 8, status: 'available' } },
      { categoryTh: 'งานสร้างสรรค์ / สิทธิบัตร / อนุสิทธิบัตร', count: { value: 1, status: 'available' } },
    ],
    indicatorMeasurements: [
      { indicatorId: 'IND-01', actual: 71.4, target: 68.0, status: 'available', sourceLabelTh: 'demo_inst_sci_2568.xlsx', updatedAtTh: '18 ก.ย. 2568' },
      { indicatorId: 'IND-02', actual: 57.1, target: 52.0, status: 'available', sourceLabelTh: 'demo_inst_sci_2568.xlsx', updatedAtTh: '18 ก.ย. 2568' },
      { indicatorId: 'IND-03', actual: 34, target: 32, status: 'available', sourceLabelTh: 'demo_pub_sci_2568.csv', updatedAtTh: '16 ก.ย. 2568' },
      { indicatorId: 'IND-04', actual: 93.0, target: 90.0, status: 'available', sourceLabelTh: 'demo_std_sci_2568.csv', updatedAtTh: '14 ก.ย. 2568' },
      { indicatorId: 'IND-05', actual: 4.44, target: 4.2, status: 'available', sourceLabelTh: 'demo_emp_sci_2568.csv', updatedAtTh: '12 ก.ย. 2568' },
      { indicatorId: 'IND-06', actual: 'ดีมาก (ตัวอย่าง)', target: 'ดีมาก', status: 'available', sourceLabelTh: 'demo_qa_sci_2568.xlsx', updatedAtTh: '10 ก.ย. 2568' },
    ],
    dataSources: [
      { id: 'DS-1', categoryTh: 'ข้อมูลอาจารย์ประจำหลักสูตร', demoSourceFile: 'demo_inst_sci_2568.xlsx', importModeTh: 'Excel ตัวอย่าง', updatedAtTh: '18 ก.ย. 2568', status: 'available', noteTh: 'ปีการศึกษาย้อนหลัง (Demo)' },
      { id: 'DS-2', categoryTh: 'ข้อมูลผลงานวิชาการและวิจัย', demoSourceFile: 'demo_pub_sci_2568.csv', importModeTh: 'CSV ตัวอย่าง', updatedAtTh: '16 ก.ย. 2568', status: 'available', noteTh: 'ปีการศึกษาย้อนหลัง (Demo)' },
    ],
    lastUpdatedTh: '18 ก.ย. 2568',
  }),
  buildProfile('SCI-DS-01', 2567, {
    instructorsTotal: { value: 20, status: 'available' },
    studentsTotal: { value: 410, status: 'available' },
    doctoralInstructors: { value: 13, status: 'available' },
    academicPositionInstructors: { value: 11, status: 'available' },
    academicPositionBreakdown: {
      professor: { value: 0, status: 'zero', noteTh: 'ตรวจสอบแล้ว — ไม่มี ศ. ในปี 2567' },
      associateProfessor: { value: 3, status: 'available' },
      assistantProfessor: { value: 8, status: 'available' },
      lecturer: { value: 9, status: 'available' },
    },
    studentBreakdown: {
      firstYear: { value: 112, status: 'available' },
      continuing: { value: 213, status: 'available' },
      graduatingCohort: { value: 85, status: 'available' },
    },
    publications: [
      { categoryTh: 'บทความวารสารนานาชาติ (ฐานข้อมูลสากล)', count: { value: 12, status: 'available' } },
      { categoryTh: 'บทความวารสารระดับชาติ (TCI)', count: { value: 9, status: 'available' } },
      { categoryTh: 'การประชุมวิชาการระดับนานาชาติ/ชาติ', count: { value: 7, status: 'available' } },
      { categoryTh: 'งานสร้างสรรค์ / สิทธิบัตร / อนุสิทธิบัตร', count: { value: null, status: 'missing', noteTh: 'ไม่มีการเก็บข้อมูลหมวดนี้ในปี 2567' } },
    ],
    indicatorMeasurements: [
      { indicatorId: 'IND-01', actual: 65.0, target: 65.0, status: 'available', sourceLabelTh: 'demo_inst_sci_2567.xlsx', updatedAtTh: '20 ก.ย. 2567' },
      { indicatorId: 'IND-02', actual: 55.0, target: 50.0, status: 'available', sourceLabelTh: 'demo_inst_sci_2567.xlsx', updatedAtTh: '20 ก.ย. 2567' },
      { indicatorId: 'IND-03', actual: 28, target: 30, status: 'available', sourceLabelTh: 'demo_pub_sci_2567.csv', updatedAtTh: '18 ก.ย. 2567' },
      { indicatorId: 'IND-04', actual: 91.2, target: 90.0, status: 'available', sourceLabelTh: 'demo_std_sci_2567.csv', updatedAtTh: '15 ก.ย. 2567' },
      { indicatorId: 'IND-05', actual: 4.35, target: 4.15, status: 'available', sourceLabelTh: 'demo_emp_sci_2567.csv', updatedAtTh: '12 ก.ย. 2567' },
      { indicatorId: 'IND-06', actual: 'ดี (ตัวอย่าง)', target: null, status: 'available', sourceLabelTh: 'demo_qa_sci_2567.xlsx', updatedAtTh: '10 ก.ย. 2567' },
    ],
    dataSources: [
      { id: 'DS-1', categoryTh: 'ข้อมูลอาจารย์และนักศึกษา', demoSourceFile: 'demo_sci_2567.xlsx', importModeTh: 'Excel ตัวอย่าง', updatedAtTh: '20 ก.ย. 2567', status: 'available', noteTh: 'ปีการศึกษาย้อนหลัง (Demo)' },
    ],
    lastUpdatedTh: '20 ก.ย. 2567',
  }),

  // ===================== SCI-BIO-02 =====================
  buildProfile('SCI-BIO-02', 2569, {
    instructorsTotal: { value: 19, status: 'available' },
    studentsTotal: { value: 385, status: 'available' },
    doctoralInstructors: { value: 12, status: 'available' },
    academicPositionInstructors: { value: 10, status: 'available' },
    academicPositionBreakdown: {
      professor: { value: 0, status: 'zero', noteTh: 'ตรวจสอบแล้ว — ไม่มีตำแหน่ง ศ.' },
      associateProfessor: { value: 3, status: 'available' },
      assistantProfessor: { value: 7, status: 'available' },
      lecturer: { value: 9, status: 'available' },
    },
    studentBreakdown: {
      firstYear: { value: 98, status: 'available' },
      continuing: { value: 202, status: 'available' },
      graduatingCohort: { value: 85, status: 'available' },
    },
    publications: [
      { categoryTh: 'บทความวารสารนานาชาติ (ฐานข้อมูลสากล)', count: { value: 14, status: 'available' } },
      { categoryTh: 'บทความวารสารระดับชาติ (TCI)', count: { value: 8, status: 'available' } },
      { categoryTh: 'การประชุมวิชาการระดับนานาชาติ/ชาติ', count: { value: 6, status: 'available' } },
      { categoryTh: 'งานสร้างสรรค์ / สิทธิบัตร / อนุสิทธิบัตร', count: { value: 2, status: 'available' } },
    ],
    indicatorMeasurements: [
      { indicatorId: 'IND-01', actual: 63.2, target: 65.0, status: 'available', sourceLabelTh: 'demo_inst_sci_2569.xlsx', updatedAtTh: '11 ธ.ค. 2569' },
      { indicatorId: 'IND-02', actual: 52.6, target: 55.0, status: 'available', sourceLabelTh: 'demo_inst_sci_2569.xlsx', updatedAtTh: '11 ธ.ค. 2569' },
      { indicatorId: 'IND-03', actual: 30, target: 28, status: 'available', sourceLabelTh: 'demo_pub_sci_2569.csv', updatedAtTh: '10 ธ.ค. 2569' },
      { indicatorId: 'IND-04', actual: 89.8, target: 90.0, status: 'available', sourceLabelTh: 'demo_std_sci_2569.csv', updatedAtTh: '09 ธ.ค. 2569' },
      { indicatorId: 'IND-05', actual: null, target: 4.2, status: 'missing', sourceLabelTh: 'ยังไม่ได้รับไฟล์ผลสำรวจ (Demo)', updatedAtTh: '—', noteTh: 'ขาดข้อมูลผลสำรวจ — ไม่แปลงเป็น 0' },
      { indicatorId: 'IND-06', actual: 'ดี (ตัวอย่าง)', target: 'ดีมาก', status: 'available', sourceLabelTh: 'demo_qa_sci_2569.xlsx', updatedAtTh: '02 ธ.ค. 2569' },
    ],
    dataSources: [
      { id: 'DS-1', categoryTh: 'ข้อมูลอาจารย์และนักศึกษา', demoSourceFile: 'demo_inst_sci_2569.xlsx', importModeTh: 'Excel ตัวอย่าง', updatedAtTh: '11 ธ.ค. 2569', status: 'available', noteTh: 'ข้อมูลครบถ้วน (Demo)' },
      { id: 'DS-2', categoryTh: 'แบบสำรวจผู้ใช้บัณฑิต', demoSourceFile: 'ยังไม่มีไฟล์นำเข้า', importModeTh: '—', updatedAtTh: '—', status: 'missing', noteTh: 'อยู่ระหว่างติดตามข้อมูลจากคณะ (Demo)' },
    ],
    lastUpdatedTh: '11 ธ.ค. 2569',
  }),
  buildProfile('SCI-BIO-02', 2568, {
    instructorsTotal: { value: 18, status: 'available' },
    studentsTotal: { value: 370, status: 'available' },
    doctoralInstructors: { value: 11, status: 'available' },
    academicPositionInstructors: { value: 9, status: 'available' },
    academicPositionBreakdown: {
      professor: { value: 0, status: 'zero' },
      associateProfessor: { value: 3, status: 'available' },
      assistantProfessor: { value: 6, status: 'available' },
      lecturer: { value: 9, status: 'available' },
    },
    studentBreakdown: {
      firstYear: { value: 95, status: 'available' },
      continuing: { value: 195, status: 'available' },
      graduatingCohort: { value: 80, status: 'available' },
    },
    publications: [
      { categoryTh: 'บทความวารสารนานาชาติ (ฐานข้อมูลสากล)', count: { value: 12, status: 'available' } },
      { categoryTh: 'บทความวารสารระดับชาติ (TCI)', count: { value: 7, status: 'available' } },
      { categoryTh: 'การประชุมวิชาการระดับนานาชาติ/ชาติ', count: { value: 5, status: 'available' } },
      { categoryTh: 'งานสร้างสรรค์ / สิทธิบัตร / อนุสิทธิบัตร', count: { value: 1, status: 'available' } },
    ],
    indicatorMeasurements: [
      { indicatorId: 'IND-01', actual: 61.1, target: 62.0, status: 'available', sourceLabelTh: 'demo_inst_sci_2568.xlsx', updatedAtTh: '18 ก.ย. 2568' },
      { indicatorId: 'IND-02', actual: 50.0, target: 50.0, status: 'available', sourceLabelTh: 'demo_inst_sci_2568.xlsx', updatedAtTh: '18 ก.ย. 2568' },
      { indicatorId: 'IND-03', actual: 25, target: 25, status: 'available', sourceLabelTh: 'demo_pub_sci_2568.csv', updatedAtTh: '16 ก.ย. 2568' },
      { indicatorId: 'IND-04', actual: 88.5, target: 88.0, status: 'available', sourceLabelTh: 'demo_std_sci_2568.csv', updatedAtTh: '14 ก.ย. 2568' },
      { indicatorId: 'IND-05', actual: 4.38, target: 4.15, status: 'available', sourceLabelTh: 'demo_emp_sci_2568.csv', updatedAtTh: '12 ก.ย. 2568' },
      { indicatorId: 'IND-06', actual: 'ดี (ตัวอย่าง)', target: 'ดี', status: 'available', sourceLabelTh: 'demo_qa_sci_2568.xlsx', updatedAtTh: '10 ก.ย. 2568' },
    ],
    dataSources: [
      { id: 'DS-1', categoryTh: 'ข้อมูลรวมประจำปี 2568', demoSourceFile: 'demo_sci_bio_2568.xlsx', importModeTh: 'Excel ตัวอย่าง', updatedAtTh: '18 ก.ย. 2568', status: 'available', noteTh: 'ปีการศึกษาย้อนหลัง (Demo)' },
    ],
    lastUpdatedTh: '18 ก.ย. 2568',
  }),
  buildProfile('SCI-BIO-02', 2567, {
    instructorsTotal: { value: 18, status: 'available' },
    studentsTotal: { value: 355, status: 'available' },
    doctoralInstructors: { value: 10, status: 'available' },
    academicPositionInstructors: { value: 8, status: 'available' },
    academicPositionBreakdown: {
      professor: { value: 0, status: 'zero' },
      associateProfessor: { value: 2, status: 'available' },
      assistantProfessor: { value: 6, status: 'available' },
      lecturer: { value: 10, status: 'available' },
    },
    studentBreakdown: {
      firstYear: { value: 90, status: 'available' },
      continuing: { value: 188, status: 'available' },
      graduatingCohort: { value: 77, status: 'available' },
    },
    publications: [
      { categoryTh: 'บทความวารสารนานาชาติ (ฐานข้อมูลสากล)', count: { value: 10, status: 'available' } },
      { categoryTh: 'บทความวารสารระดับชาติ (TCI)', count: { value: 6, status: 'available' } },
      { categoryTh: 'การประชุมวิชาการระดับนานาชาติ/ชาติ', count: { value: 6, status: 'available' } },
      { categoryTh: 'งานสร้างสรรค์ / สิทธิบัตร / อนุสิทธิบัตร', count: { value: 0, status: 'zero' } },
    ],
    indicatorMeasurements: [
      { indicatorId: 'IND-01', actual: 55.6, target: 60.0, status: 'available', sourceLabelTh: 'demo_inst_sci_2567.xlsx', updatedAtTh: '20 ก.ย. 2567' },
      { indicatorId: 'IND-02', actual: 44.4, target: 45.0, status: 'available', sourceLabelTh: 'demo_inst_sci_2567.xlsx', updatedAtTh: '20 ก.ย. 2567' },
      { indicatorId: 'IND-03', actual: 22, target: 24, status: 'available', sourceLabelTh: 'demo_pub_sci_2567.csv', updatedAtTh: '18 ก.ย. 2567' },
      { indicatorId: 'IND-04', actual: 87.9, target: 88.0, status: 'available', sourceLabelTh: 'demo_std_sci_2567.csv', updatedAtTh: '15 ก.ย. 2567' },
      { indicatorId: 'IND-05', actual: 4.21, target: 4.1, status: 'available', sourceLabelTh: 'demo_emp_sci_2567.csv', updatedAtTh: '12 ก.ย. 2567' },
      { indicatorId: 'IND-06', actual: null, target: null, status: 'missing', sourceLabelTh: 'ไม่พบข้อมูล (Demo)', updatedAtTh: '—' },
    ],
    dataSources: [
      { id: 'DS-1', categoryTh: 'ข้อมูลรวมประจำปี 2567', demoSourceFile: 'demo_sci_bio_2567.xlsx', importModeTh: 'Excel ตัวอย่าง', updatedAtTh: '20 ก.ย. 2567', status: 'available', noteTh: 'ปีการศึกษาย้อนหลัง (Demo)' },
    ],
    lastUpdatedTh: '20 ก.ย. 2567',
  }),

  // ===================== SCI-CHEM-03 =====================
  buildProfile('SCI-CHEM-03', 2569, {
    instructorsTotal: { value: 12, status: 'available' },
    studentsTotal: { value: 48, status: 'available' },
    doctoralInstructors: { value: 11, status: 'available' },
    academicPositionInstructors: { value: 9, status: 'available' },
    academicPositionBreakdown: {
      professor: { value: 2, status: 'available' },
      associateProfessor: { value: 4, status: 'available' },
      assistantProfessor: { value: 3, status: 'available' },
      lecturer: { value: 3, status: 'available' },
    },
    studentBreakdown: {
      firstYear: { value: 22, status: 'available' },
      continuing: { value: 26, status: 'available' },
      graduatingCohort: { value: null, status: 'pending', noteTh: 'อยู่ระหว่างตรวจรายชื่อผู้คาดว่าจะสำเร็จการศึกษา' },
    },
    publications: [
      { categoryTh: 'บทความวารสารนานาชาติ (ฐานข้อมูลสากล)', count: { value: 16, status: 'available' } },
      { categoryTh: 'บทความวารสารระดับชาติ (TCI)', count: { value: 5, status: 'available' } },
      { categoryTh: 'การประชุมวิชาการระดับนานาชาติ/ชาติ', count: { value: 5, status: 'available' } },
      { categoryTh: 'งานสร้างสรรค์ / สิทธิบัตร / อนุสิทธิบัตร', count: { value: 0, status: 'zero', noteTh: 'ตรวจสอบแล้ว — ค่าจริงเป็น 0' } },
    ],
    indicatorMeasurements: [
      { indicatorId: 'IND-01', actual: 91.7, target: 85.0, status: 'available', sourceLabelTh: 'demo_inst_sci_2569.xlsx', updatedAtTh: '11 ธ.ค. 2569' },
      { indicatorId: 'IND-02', actual: 75.0, target: 70.0, status: 'available', sourceLabelTh: 'demo_inst_sci_2569.xlsx', updatedAtTh: '11 ธ.ค. 2569' },
      { indicatorId: 'IND-03', actual: 26, target: 25, status: 'available', sourceLabelTh: 'demo_pub_sci_2569.csv', updatedAtTh: '10 ธ.ค. 2569' },
      { indicatorId: 'IND-04', actual: null, target: null, status: 'not_applicable', sourceLabelTh: 'เกณฑ์เฉพาะระดับปริญญาตรี (Demo)', updatedAtTh: '09 ธ.ค. 2569', noteTh: 'หลักสูตรระดับปริญญาโทไม่ใช้ตัวชี้วัดอัตราคงอยู่ชั้นปีที่ 1' },
      { indicatorId: 'IND-05', actual: null, target: 4.35, status: 'pending', sourceLabelTh: 'อยู่ระหว่างรวบรวมผล (Demo)', updatedAtTh: '05 ธ.ค. 2569' },
      { indicatorId: 'IND-06', actual: 'ดีมาก (ตัวอย่าง)', target: null, status: 'available', sourceLabelTh: 'demo_qa_sci_2569.xlsx', updatedAtTh: '02 ธ.ค. 2569' },
    ],
    dataSources: [
      { id: 'DS-1', categoryTh: 'ข้อมูลอาจารย์และบัณฑิตศึกษา', demoSourceFile: 'demo_grad_sci_2569.xlsx', importModeTh: 'Excel ตัวอย่าง', updatedAtTh: '11 ธ.ค. 2569', status: 'available', noteTh: 'ข้อมูลตัวอย่างระดับปริญญาโท' },
      { id: 'DS-2', categoryTh: 'แบบสำรวจผู้ใช้บัณฑิต', demoSourceFile: 'demo_emp_pending_2569.csv', importModeTh: 'CSV ตัวอย่าง', updatedAtTh: '05 ธ.ค. 2569', status: 'pending', noteTh: 'รอการยืนยันผลการตรวจข้อมูล' },
    ],
    lastUpdatedTh: '11 ธ.ค. 2569',
  }),
  buildProfile('SCI-CHEM-03', 2568, {
    instructorsTotal: { value: 12, status: 'available' },
    studentsTotal: { value: 44, status: 'available' },
    doctoralInstructors: { value: 10, status: 'available' },
    academicPositionInstructors: { value: 8, status: 'available' },
    academicPositionBreakdown: {
      professor: { value: 2, status: 'available' },
      associateProfessor: { value: 3, status: 'available' },
      assistantProfessor: { value: 3, status: 'available' },
      lecturer: { value: 4, status: 'available' },
    },
    studentBreakdown: {
      firstYear: { value: 20, status: 'available' },
      continuing: { value: 24, status: 'available' },
      graduatingCohort: { value: 18, status: 'available' },
    },
    publications: [
      { categoryTh: 'บทความวารสารนานาชาติ (ฐานข้อมูลสากล)', count: { value: 14, status: 'available' } },
      { categoryTh: 'บทความวารสารระดับชาติ (TCI)', count: { value: 6, status: 'available' } },
      { categoryTh: 'การประชุมวิชาการระดับนานาชาติ/ชาติ', count: { value: 4, status: 'available' } },
      { categoryTh: 'งานสร้างสรรค์ / สิทธิบัตร / อนุสิทธิบัตร', count: { value: 0, status: 'zero' } },
    ],
    indicatorMeasurements: [
      { indicatorId: 'IND-01', actual: 83.3, target: 80.0, status: 'available', sourceLabelTh: 'demo_inst_sci_2568.xlsx', updatedAtTh: '18 ก.ย. 2568' },
      { indicatorId: 'IND-02', actual: 66.7, target: 65.0, status: 'available', sourceLabelTh: 'demo_inst_sci_2568.xlsx', updatedAtTh: '18 ก.ย. 2568' },
      { indicatorId: 'IND-03', actual: 24, target: 22, status: 'available', sourceLabelTh: 'demo_pub_sci_2568.csv', updatedAtTh: '16 ก.ย. 2568' },
      { indicatorId: 'IND-04', actual: null, target: null, status: 'not_applicable', sourceLabelTh: 'ไม่เกี่ยวข้องกับระดับ ป.โท', updatedAtTh: '14 ก.ย. 2568' },
      { indicatorId: 'IND-05', actual: 4.48, target: 4.3, status: 'available', sourceLabelTh: 'demo_emp_sci_2568.csv', updatedAtTh: '12 ก.ย. 2568' },
      { indicatorId: 'IND-06', actual: 'ดีมาก (ตัวอย่าง)', target: 'ดีมาก', status: 'available', sourceLabelTh: 'demo_qa_sci_2568.xlsx', updatedAtTh: '10 ก.ย. 2568' },
    ],
    dataSources: [
      { id: 'DS-1', categoryTh: 'ข้อมูลบัณฑิตศึกษา 2568', demoSourceFile: 'demo_grad_sci_2568.xlsx', importModeTh: 'Excel ตัวอย่าง', updatedAtTh: '18 ก.ย. 2568', status: 'available', noteTh: 'ปีการศึกษาย้อนหลัง (Demo)' },
    ],
    lastUpdatedTh: '18 ก.ย. 2568',
  }),
  buildProfile('SCI-CHEM-03', 2567, {
    instructorsTotal: { value: 11, status: 'available' },
    studentsTotal: { value: 40, status: 'available' },
    doctoralInstructors: { value: 9, status: 'available' },
    academicPositionInstructors: { value: 8, status: 'available' },
    academicPositionBreakdown: {
      professor: { value: 1, status: 'available' },
      associateProfessor: { value: 4, status: 'available' },
      assistantProfessor: { value: 3, status: 'available' },
      lecturer: { value: 3, status: 'available' },
    },
    studentBreakdown: {
      firstYear: { value: 18, status: 'available' },
      continuing: { value: 22, status: 'available' },
      graduatingCohort: { value: 15, status: 'available' },
    },
    publications: [
      { categoryTh: 'บทความวารสารนานาชาติ (ฐานข้อมูลสากล)', count: { value: 12, status: 'available' } },
      { categoryTh: 'บทความวารสารระดับชาติ (TCI)', count: { value: 4, status: 'available' } },
      { categoryTh: 'การประชุมวิชาการระดับนานาชาติ/ชาติ', count: { value: 4, status: 'available' } },
      { categoryTh: 'งานสร้างสรรค์ / สิทธิบัตร / อนุสิทธิบัตร', count: { value: 0, status: 'zero' } },
    ],
    indicatorMeasurements: [
      { indicatorId: 'IND-01', actual: 81.8, target: 80.0, status: 'available', sourceLabelTh: 'demo_inst_sci_2567.xlsx', updatedAtTh: '20 ก.ย. 2567' },
      { indicatorId: 'IND-02', actual: 72.7, target: 65.0, status: 'available', sourceLabelTh: 'demo_inst_sci_2567.xlsx', updatedAtTh: '20 ก.ย. 2567' },
      { indicatorId: 'IND-03', actual: 20, target: 20, status: 'available', sourceLabelTh: 'demo_pub_sci_2567.csv', updatedAtTh: '18 ก.ย. 2567' },
      { indicatorId: 'IND-04', actual: null, target: null, status: 'not_applicable', sourceLabelTh: 'ไม่เกี่ยวข้องกับระดับ ป.โท', updatedAtTh: '15 ก.ย. 2567' },
      { indicatorId: 'IND-05', actual: 4.35, target: 4.2, status: 'available', sourceLabelTh: 'demo_emp_sci_2567.csv', updatedAtTh: '12 ก.ย. 2567' },
      { indicatorId: 'IND-06', actual: null, target: null, status: 'missing', sourceLabelTh: 'ไม่พบข้อมูล (Demo)', updatedAtTh: '—' },
    ],
    dataSources: [
      { id: 'DS-1', categoryTh: 'ข้อมูลบัณฑิตศึกษา 2567', demoSourceFile: 'demo_grad_sci_2567.xlsx', importModeTh: 'Excel ตัวอย่าง', updatedAtTh: '20 ก.ย. 2567', status: 'available', noteTh: 'ปีการศึกษาย้อนหลัง (Demo)' },
    ],
    lastUpdatedTh: '20 ก.ย. 2567',
  }),

  // ===================== BUS-FIN-01 =====================
  buildProfile('BUS-FIN-01', 2569, {
    instructorsTotal: { value: 25, status: 'available' },
    studentsTotal: { value: 740, status: 'available' },
    doctoralInstructors: { value: 11, status: 'available' },
    academicPositionInstructors: { value: 10, status: 'available' },
    academicPositionBreakdown: {
      professor: { value: 0, status: 'zero' },
      associateProfessor: { value: 2, status: 'available' },
      assistantProfessor: { value: 8, status: 'available' },
      lecturer: { value: 15, status: 'available' },
    },
    studentBreakdown: {
      firstYear: { value: 210, status: 'available' },
      continuing: { value: 380, status: 'available' },
      graduatingCohort: { value: 150, status: 'available' },
    },
    publications: [
      { categoryTh: 'บทความวารสารนานาชาติ (ฐานข้อมูลสากล)', count: { value: 8, status: 'available' } },
      { categoryTh: 'บทความวารสารระดับชาติ (TCI)', count: { value: 12, status: 'available' } },
      { categoryTh: 'การประชุมวิชาการระดับนานาชาติ/ชาติ', count: { value: 9, status: 'available' } },
      { categoryTh: 'งานสร้างสรรค์ / สิทธิบัตร / อนุสิทธิบัตร', count: { value: null, status: 'not_applicable', noteTh: 'ไม่ได้กำหนดในสาขาบริหารธุรกิจ' } },
    ],
    indicatorMeasurements: [
      { indicatorId: 'IND-01', actual: 44.0, target: 48.0, status: 'available', sourceLabelTh: 'demo_inst_bus_2569.xlsx', updatedAtTh: '10 ธ.ค. 2569' },
      { indicatorId: 'IND-02', actual: 40.0, target: 42.0, status: 'available', sourceLabelTh: 'demo_inst_bus_2569.xlsx', updatedAtTh: '10 ธ.ค. 2569' },
      { indicatorId: 'IND-03', actual: 29, target: 30, status: 'available', sourceLabelTh: 'demo_pub_bus_2569.csv', updatedAtTh: '09 ธ.ค. 2569' },
      { indicatorId: 'IND-04', actual: 93.8, target: 90.0, status: 'available', sourceLabelTh: 'demo_std_bus_2569.csv', updatedAtTh: '08 ธ.ค. 2569' },
      { indicatorId: 'IND-05', actual: 4.36, target: 4.2, status: 'available', sourceLabelTh: 'demo_emp_bus_2569.csv', updatedAtTh: '06 ธ.ค. 2569' },
      { indicatorId: 'IND-06', actual: 'ดี (ตัวอย่าง)', target: 'ดี', status: 'available', sourceLabelTh: 'demo_qa_bus_2569.xlsx', updatedAtTh: '04 ธ.ค. 2569' },
    ],
    dataSources: [
      { id: 'DS-1', categoryTh: 'ข้อมูลอาจารย์และนักศึกษา', demoSourceFile: 'demo_bus_2569.xlsx', importModeTh: 'Excel ตัวอย่าง', updatedAtTh: '10 ธ.ค. 2569', status: 'available', noteTh: 'นำเข้าข้อมูลเรียบร้อย (Demo)' },
      { id: 'DS-2', categoryTh: 'ผลงานทางวิชาการ', demoSourceFile: 'demo_pub_bus_2569.csv', importModeTh: 'CSV ตัวอย่าง', updatedAtTh: '09 ธ.ค. 2569', status: 'available', noteTh: 'นำเข้าข้อมูลเรียบร้อย (Demo)' },
    ],
    lastUpdatedTh: '10 ธ.ค. 2569',
  }),
  buildProfile('BUS-FIN-01', 2568, {
    instructorsTotal: { value: 24, status: 'available' },
    studentsTotal: { value: 705, status: 'available' },
    doctoralInstructors: { value: 10, status: 'available' },
    academicPositionInstructors: { value: 9, status: 'available' },
    academicPositionBreakdown: {
      professor: { value: 0, status: 'zero' },
      associateProfessor: { value: 2, status: 'available' },
      assistantProfessor: { value: 7, status: 'available' },
      lecturer: { value: 15, status: 'available' },
    },
    studentBreakdown: {
      firstYear: { value: 198, status: 'available' },
      continuing: { value: 367, status: 'available' },
      graduatingCohort: { value: 140, status: 'available' },
    },
    publications: [
      { categoryTh: 'บทความวารสารนานาชาติ (ฐานข้อมูลสากล)', count: { value: 7, status: 'available' } },
      { categoryTh: 'บทความวารสารระดับชาติ (TCI)', count: { value: 11, status: 'available' } },
      { categoryTh: 'การประชุมวิชาการระดับนานาชาติ/ชาติ', count: { value: 8, status: 'available' } },
      { categoryTh: 'งานสร้างสรรค์ / สิทธิบัตร / อนุสิทธิบัตร', count: { value: null, status: 'not_applicable' } },
    ],
    indicatorMeasurements: [
      { indicatorId: 'IND-01', actual: 41.7, target: 45.0, status: 'available', sourceLabelTh: 'demo_inst_bus_2568.xlsx', updatedAtTh: '17 ก.ย. 2568' },
      { indicatorId: 'IND-02', actual: 37.5, target: 40.0, status: 'available', sourceLabelTh: 'demo_inst_bus_2568.xlsx', updatedAtTh: '17 ก.ย. 2568' },
      { indicatorId: 'IND-03', actual: 26, target: 28, status: 'available', sourceLabelTh: 'demo_pub_bus_2568.csv', updatedAtTh: '15 ก.ย. 2568' },
      { indicatorId: 'IND-04', actual: 92.1, target: 89.0, status: 'available', sourceLabelTh: 'demo_std_bus_2568.csv', updatedAtTh: '14 ก.ย. 2568' },
      { indicatorId: 'IND-05', actual: 4.29, target: 4.15, status: 'available', sourceLabelTh: 'demo_emp_bus_2568.csv', updatedAtTh: '12 ก.ย. 2568' },
      { indicatorId: 'IND-06', actual: 'ดี (ตัวอย่าง)', target: 'ดี', status: 'available', sourceLabelTh: 'demo_qa_bus_2568.xlsx', updatedAtTh: '10 ก.ย. 2568' },
    ],
    dataSources: [
      { id: 'DS-1', categoryTh: 'ข้อมูลรวมปี 2568', demoSourceFile: 'demo_bus_2568.xlsx', importModeTh: 'Excel ตัวอย่าง', updatedAtTh: '17 ก.ย. 2568', status: 'available', noteTh: 'ปีการศึกษาย้อนหลัง (Demo)' },
    ],
    lastUpdatedTh: '17 ก.ย. 2568',
  }),
  buildProfile('BUS-FIN-01', 2567, {
    instructorsTotal: { value: 23, status: 'available' },
    studentsTotal: { value: 660, status: 'available' },
    doctoralInstructors: { value: 9, status: 'available' },
    academicPositionInstructors: { value: 8, status: 'available' },
    academicPositionBreakdown: {
      professor: { value: 0, status: 'zero' },
      associateProfessor: { value: 1, status: 'available' },
      assistantProfessor: { value: 7, status: 'available' },
      lecturer: { value: 15, status: 'available' },
    },
    studentBreakdown: {
      firstYear: { value: 185, status: 'available' },
      continuing: { value: 345, status: 'available' },
      graduatingCohort: { value: 130, status: 'available' },
    },
    publications: [
      { categoryTh: 'บทความวารสารนานาชาติ (ฐานข้อมูลสากล)', count: { value: 6, status: 'available' } },
      { categoryTh: 'บทความวารสารระดับชาติ (TCI)', count: { value: 10, status: 'available' } },
      { categoryTh: 'การประชุมวิชาการระดับนานาชาติ/ชาติ', count: { value: 7, status: 'available' } },
      { categoryTh: 'งานสร้างสรรค์ / สิทธิบัตร / อนุสิทธิบัตร', count: { value: null, status: 'not_applicable' } },
    ],
    indicatorMeasurements: [
      { indicatorId: 'IND-01', actual: 39.1, target: 42.0, status: 'available', sourceLabelTh: 'demo_inst_bus_2567.xlsx', updatedAtTh: '19 ก.ย. 2567' },
      { indicatorId: 'IND-02', actual: 34.8, target: 38.0, status: 'available', sourceLabelTh: 'demo_inst_bus_2567.xlsx', updatedAtTh: '19 ก.ย. 2567' },
      { indicatorId: 'IND-03', actual: 23, target: 25, status: 'available', sourceLabelTh: 'demo_pub_bus_2567.csv', updatedAtTh: '17 ก.ย. 2567' },
      { indicatorId: 'IND-04', actual: 90.5, target: 88.0, status: 'available', sourceLabelTh: 'demo_std_bus_2567.csv', updatedAtTh: '15 ก.ย. 2567' },
      { indicatorId: 'IND-05', actual: 4.18, target: 4.05, status: 'available', sourceLabelTh: 'demo_emp_bus_2567.csv', updatedAtTh: '13 ก.ย. 2567' },
      { indicatorId: 'IND-06', actual: 'ดี (ตัวอย่าง)', target: null, status: 'available', sourceLabelTh: 'demo_qa_bus_2567.xlsx', updatedAtTh: '10 ก.ย. 2567' },
    ],
    dataSources: [
      { id: 'DS-1', categoryTh: 'ข้อมูลรวมปี 2567', demoSourceFile: 'demo_bus_2567.xlsx', importModeTh: 'Excel ตัวอย่าง', updatedAtTh: '19 ก.ย. 2567', status: 'available', noteTh: 'ปีการศึกษาย้อนหลัง (Demo)' },
    ],
    lastUpdatedTh: '19 ก.ย. 2567',
  }),

  // ===================== BUS-MKT-02 =====================
  buildProfile('BUS-MKT-02', 2569, {
    instructorsTotal: { value: 23, status: 'available' },
    studentsTotal: { value: 650, status: 'available' },
    doctoralInstructors: { value: 8, status: 'available' },
    academicPositionInstructors: { value: 8, status: 'available' },
    academicPositionBreakdown: {
      professor: { value: 0, status: 'zero', noteTh: 'ตรวจสอบแล้ว — ไม่มีตำแหน่ง ศ.' },
      associateProfessor: { value: 1, status: 'available' },
      assistantProfessor: { value: 7, status: 'available' },
      lecturer: { value: 15, status: 'available' },
    },
    studentBreakdown: {
      firstYear: { value: 184, status: 'available' },
      continuing: { value: 332, status: 'available' },
      graduatingCohort: { value: 134, status: 'available' },
    },
    publications: [
      { categoryTh: 'บทความวารสารนานาชาติ (ฐานข้อมูลสากล)', count: { value: 0, status: 'zero', noteTh: 'ตรวจสอบแล้ว — ยังไม่มีบทความวารสารนานาชาติในปี 2569' } },
      { categoryTh: 'บทความวารสารระดับชาติ (TCI)', count: { value: 11, status: 'available' } },
      { categoryTh: 'การประชุมวิชาการระดับนานาชาติ/ชาติ', count: { value: 12, status: 'available' } },
      { categoryTh: 'งานสร้างสรรค์ / สิทธิบัตร / อนุสิทธิบัตร', count: { value: null, status: 'missing', noteTh: 'ยังไม่ได้กรอกข้อมูลหมวดนี้' } },
    ],
    indicatorMeasurements: [
      { indicatorId: 'IND-01', actual: 34.8, target: 40.0, status: 'available', sourceLabelTh: 'demo_inst_bus_2569.xlsx', updatedAtTh: '10 ธ.ค. 2569' },
      { indicatorId: 'IND-02', actual: 34.8, target: null, status: 'available', sourceLabelTh: 'demo_inst_bus_2569.xlsx', updatedAtTh: '10 ธ.ค. 2569', noteTh: 'ยังไม่ได้กำหนดเป้าหมายระดับหลักสูตร' },
      { indicatorId: 'IND-03', actual: 23, target: 25, status: 'available', sourceLabelTh: 'demo_pub_bus_2569.csv', updatedAtTh: '09 ธ.ค. 2569' },
      { indicatorId: 'IND-04', actual: 92.4, target: 90.0, status: 'available', sourceLabelTh: 'demo_std_bus_2569.csv', updatedAtTh: '08 ธ.ค. 2569' },
      { indicatorId: 'IND-05', actual: null, target: 4.15, status: 'missing', sourceLabelTh: 'ไม่พบไฟล์ผลสำรวจ (Demo)', updatedAtTh: '—', noteTh: 'ขาดข้อมูล — ไม่แสดงเป็น 0' },
      { indicatorId: 'IND-06', actual: null, target: 'ดี', status: 'pending', sourceLabelTh: 'รอตรวจทานโดยคณะกรรมการ (Demo)', updatedAtTh: '04 ธ.ค. 2569' },
    ],
    dataSources: [
      { id: 'DS-1', categoryTh: 'ข้อมูลอาจารย์และนักศึกษา', demoSourceFile: 'demo_bus_2569.xlsx', importModeTh: 'Excel ตัวอย่าง', updatedAtTh: '10 ธ.ค. 2569', status: 'available', noteTh: 'นำเข้าเรียบร้อย (Demo)' },
      { id: 'DS-2', categoryTh: 'ผลสำรวจความพึงพอใจผู้ใช้บัณฑิต', demoSourceFile: 'ยังไม่มีไฟล์นำเข้า', importModeTh: '—', updatedAtTh: '—', status: 'missing', noteTh: 'ขาดข้อมูลต้นทาง (Demo)' },
    ],
    lastUpdatedTh: '10 ธ.ค. 2569',
  }),
  buildProfile('BUS-MKT-02', 2568, {
    instructorsTotal: { value: 22, status: 'available' },
    studentsTotal: { value: 615, status: 'available' },
    doctoralInstructors: { value: 8, status: 'available' },
    academicPositionInstructors: { value: 7, status: 'available' },
    academicPositionBreakdown: {
      professor: { value: 0, status: 'zero' },
      associateProfessor: { value: 1, status: 'available' },
      assistantProfessor: { value: 6, status: 'available' },
      lecturer: { value: 15, status: 'available' },
    },
    studentBreakdown: {
      firstYear: { value: 174, status: 'available' },
      continuing: { value: 315, status: 'available' },
      graduatingCohort: { value: 126, status: 'available' },
    },
    publications: [
      { categoryTh: 'บทความวารสารนานาชาติ (ฐานข้อมูลสากล)', count: { value: 3, status: 'available' } },
      { categoryTh: 'บทความวารสารระดับชาติ (TCI)', count: { value: 10, status: 'available' } },
      { categoryTh: 'การประชุมวิชาการระดับนานาชาติ/ชาติ', count: { value: 9, status: 'available' } },
      { categoryTh: 'งานสร้างสรรค์ / สิทธิบัตร / อนุสิทธิบัตร', count: { value: 0, status: 'zero' } },
    ],
    indicatorMeasurements: [
      { indicatorId: 'IND-01', actual: 36.4, target: 40.0, status: 'available', sourceLabelTh: 'demo_inst_bus_2568.xlsx', updatedAtTh: '17 ก.ย. 2568' },
      { indicatorId: 'IND-02', actual: 31.8, target: 35.0, status: 'available', sourceLabelTh: 'demo_inst_bus_2568.xlsx', updatedAtTh: '17 ก.ย. 2568' },
      { indicatorId: 'IND-03', actual: 22, target: 24, status: 'available', sourceLabelTh: 'demo_pub_bus_2568.csv', updatedAtTh: '15 ก.ย. 2568' },
      { indicatorId: 'IND-04', actual: 90.8, target: 89.0, status: 'available', sourceLabelTh: 'demo_std_bus_2568.csv', updatedAtTh: '14 ก.ย. 2568' },
      { indicatorId: 'IND-05', actual: 4.2, target: 4.1, status: 'available', sourceLabelTh: 'demo_emp_bus_2568.csv', updatedAtTh: '12 ก.ย. 2568' },
      { indicatorId: 'IND-06', actual: 'ดี (ตัวอย่าง)', target: 'ดี', status: 'available', sourceLabelTh: 'demo_qa_bus_2568.xlsx', updatedAtTh: '10 ก.ย. 2568' },
    ],
    dataSources: [
      { id: 'DS-1', categoryTh: 'ข้อมูลรวมปี 2568', demoSourceFile: 'demo_bus_2568.xlsx', importModeTh: 'Excel ตัวอย่าง', updatedAtTh: '17 ก.ย. 2568', status: 'available', noteTh: 'ปีการศึกษาย้อนหลัง (Demo)' },
    ],
    lastUpdatedTh: '17 ก.ย. 2568',
  }),
  buildProfile('BUS-MKT-02', 2567, {
    instructorsTotal: { value: 21, status: 'available' },
    studentsTotal: { value: 580, status: 'available' },
    doctoralInstructors: { value: 7, status: 'available' },
    academicPositionInstructors: { value: 7, status: 'available' },
    academicPositionBreakdown: {
      professor: { value: 0, status: 'zero' },
      associateProfessor: { value: 1, status: 'available' },
      assistantProfessor: { value: 6, status: 'available' },
      lecturer: { value: 14, status: 'available' },
    },
    studentBreakdown: {
      firstYear: { value: 165, status: 'available' },
      continuing: { value: 295, status: 'available' },
      graduatingCohort: { value: 120, status: 'available' },
    },
    publications: [
      { categoryTh: 'บทความวารสารนานาชาติ (ฐานข้อมูลสากล)', count: { value: 2, status: 'available' } },
      { categoryTh: 'บทความวารสารระดับชาติ (TCI)', count: { value: 9, status: 'available' } },
      { categoryTh: 'การประชุมวิชาการระดับนานาชาติ/ชาติ', count: { value: 8, status: 'available' } },
      { categoryTh: 'งานสร้างสรรค์ / สิทธิบัตร / อนุสิทธิบัตร', count: { value: 0, status: 'zero' } },
    ],
    indicatorMeasurements: [
      { indicatorId: 'IND-01', actual: 33.3, target: 38.0, status: 'available', sourceLabelTh: 'demo_inst_bus_2567.xlsx', updatedAtTh: '19 ก.ย. 2567' },
      { indicatorId: 'IND-02', actual: 33.3, target: 35.0, status: 'available', sourceLabelTh: 'demo_inst_bus_2567.xlsx', updatedAtTh: '19 ก.ย. 2567' },
      { indicatorId: 'IND-03', actual: 19, target: 22, status: 'available', sourceLabelTh: 'demo_pub_bus_2567.csv', updatedAtTh: '17 ก.ย. 2567' },
      { indicatorId: 'IND-04', actual: 89.1, target: 88.0, status: 'available', sourceLabelTh: 'demo_std_bus_2567.csv', updatedAtTh: '15 ก.ย. 2567' },
      { indicatorId: 'IND-05', actual: 4.05, target: 4.0, status: 'available', sourceLabelTh: 'demo_emp_bus_2567.csv', updatedAtTh: '13 ก.ย. 2567' },
      { indicatorId: 'IND-06', actual: null, target: null, status: 'missing', sourceLabelTh: 'ไม่พบข้อมูล (Demo)', updatedAtTh: '—' },
    ],
    dataSources: [
      { id: 'DS-1', categoryTh: 'ข้อมูลรวมปี 2567', demoSourceFile: 'demo_bus_2567.xlsx', importModeTh: 'Excel ตัวอย่าง', updatedAtTh: '19 ก.ย. 2567', status: 'available', noteTh: 'ปีการศึกษาย้อนหลัง (Demo)' },
    ],
    lastUpdatedTh: '19 ก.ย. 2567',
  }),

  // ===================== ENG-ROB-01 =====================
  buildProfile('ENG-ROB-01', 2569, {
    instructorsTotal: { value: 34, status: 'available' },
    studentsTotal: { value: 780, status: 'available' },
    doctoralInstructors: { value: 20, status: 'available' },
    academicPositionInstructors: { value: 18, status: 'available' },
    academicPositionBreakdown: {
      professor: { value: 1, status: 'available' },
      associateProfessor: { value: 6, status: 'available' },
      assistantProfessor: { value: 11, status: 'available' },
      lecturer: { value: 16, status: 'available' },
    },
    studentBreakdown: {
      firstYear: { value: 215, status: 'available' },
      continuing: { value: 405, status: 'available' },
      graduatingCohort: { value: 160, status: 'available' },
    },
    publications: [
      { categoryTh: 'บทความวารสารนานาชาติ (ฐานข้อมูลสากล)', count: { value: 24, status: 'available' } },
      { categoryTh: 'บทความวารสารระดับชาติ (TCI)', count: { value: 10, status: 'available' } },
      { categoryTh: 'การประชุมวิชาการระดับนานาชาติ/ชาติ', count: { value: 18, status: 'available' } },
      { categoryTh: 'งานสร้างสรรค์ / สิทธิบัตร / อนุสิทธิบัตร', count: { value: 4, status: 'available' } },
    ],
    indicatorMeasurements: [
      { indicatorId: 'IND-01', actual: 58.8, target: 60.0, status: 'available', sourceLabelTh: 'demo_inst_eng_2569.xlsx', updatedAtTh: '11 ธ.ค. 2569' },
      { indicatorId: 'IND-02', actual: 52.9, target: 50.0, status: 'available', sourceLabelTh: 'demo_inst_eng_2569.xlsx', updatedAtTh: '11 ธ.ค. 2569' },
      { indicatorId: 'IND-03', actual: 56, target: 50, status: 'available', sourceLabelTh: 'demo_pub_eng_2569.csv', updatedAtTh: '09 ธ.ค. 2569' },
      { indicatorId: 'IND-04', actual: 88.6, target: 90.0, status: 'available', sourceLabelTh: 'demo_std_eng_2569.csv', updatedAtTh: '07 ธ.ค. 2569' },
      { indicatorId: 'IND-05', actual: 4.45, target: 4.25, status: 'available', sourceLabelTh: 'demo_emp_eng_2569.csv', updatedAtTh: '05 ธ.ค. 2569' },
      { indicatorId: 'IND-06', actual: 'ดีมาก (ตัวอย่าง)', target: 'ดีมาก', status: 'available', sourceLabelTh: 'demo_qa_eng_2569.xlsx', updatedAtTh: '02 ธ.ค. 2569' },
    ],
    dataSources: [
      { id: 'DS-1', categoryTh: 'ข้อมูลอาจารย์และนักศึกษา', demoSourceFile: 'demo_eng_2569.xlsx', importModeTh: 'Excel ตัวอย่าง', updatedAtTh: '11 ธ.ค. 2569', status: 'available', noteTh: 'ข้อมูลครบถ้วน (Demo)' },
      { id: 'DS-2', categoryTh: 'ผลงานวิจัยและสิทธิบัตร', demoSourceFile: 'demo_pub_eng_2569.csv', importModeTh: 'CSV ตัวอย่าง', updatedAtTh: '09 ธ.ค. 2569', status: 'available', noteTh: 'ข้อมูลครบถ้วน (Demo)' },
    ],
    lastUpdatedTh: '11 ธ.ค. 2569',
  }),
  buildProfile('ENG-ROB-01', 2568, {
    instructorsTotal: { value: 33, status: 'available' },
    studentsTotal: { value: 765, status: 'available' },
    doctoralInstructors: { value: 18, status: 'available' },
    academicPositionInstructors: { value: 16, status: 'available' },
    academicPositionBreakdown: {
      professor: { value: 1, status: 'available' },
      associateProfessor: { value: 5, status: 'available' },
      assistantProfessor: { value: 10, status: 'available' },
      lecturer: { value: 17, status: 'available' },
    },
    studentBreakdown: {
      firstYear: { value: 210, status: 'available' },
      continuing: { value: 398, status: 'available' },
      graduatingCohort: { value: 157, status: 'available' },
    },
    publications: [
      { categoryTh: 'บทความวารสารนานาชาติ (ฐานข้อมูลสากล)', count: { value: 20, status: 'available' } },
      { categoryTh: 'บทความวารสารระดับชาติ (TCI)', count: { value: 11, status: 'available' } },
      { categoryTh: 'การประชุมวิชาการระดับนานาชาติ/ชาติ', count: { value: 17, status: 'available' } },
      { categoryTh: 'งานสร้างสรรค์ / สิทธิบัตร / อนุสิทธิบัตร', count: { value: 3, status: 'available' } },
    ],
    indicatorMeasurements: [
      { indicatorId: 'IND-01', actual: 54.5, target: 56.0, status: 'available', sourceLabelTh: 'demo_inst_eng_2568.xlsx', updatedAtTh: '16 ก.ย. 2568' },
      { indicatorId: 'IND-02', actual: 48.5, target: 48.0, status: 'available', sourceLabelTh: 'demo_inst_eng_2568.xlsx', updatedAtTh: '16 ก.ย. 2568' },
      { indicatorId: 'IND-03', actual: 51, target: 48, status: 'available', sourceLabelTh: 'demo_pub_eng_2568.csv', updatedAtTh: '15 ก.ย. 2568' },
      { indicatorId: 'IND-04', actual: 87.2, target: 88.0, status: 'available', sourceLabelTh: 'demo_std_eng_2568.csv', updatedAtTh: '13 ก.ย. 2568' },
      { indicatorId: 'IND-05', actual: 4.32, target: 4.15, status: 'available', sourceLabelTh: 'demo_emp_eng_2568.csv', updatedAtTh: '11 ก.ย. 2568' },
      { indicatorId: 'IND-06', actual: 'ดี (ตัวอย่าง)', target: 'ดี', status: 'available', sourceLabelTh: 'demo_qa_eng_2568.xlsx', updatedAtTh: '09 ก.ย. 2568' },
    ],
    dataSources: [
      { id: 'DS-1', categoryTh: 'ข้อมูลรวมปี 2568', demoSourceFile: 'demo_eng_2568.xlsx', importModeTh: 'Excel ตัวอย่าง', updatedAtTh: '16 ก.ย. 2568', status: 'available', noteTh: 'ปีการศึกษาย้อนหลัง (Demo)' },
    ],
    lastUpdatedTh: '16 ก.ย. 2568',
  }),
  buildProfile('ENG-ROB-01', 2567, {
    instructorsTotal: { value: 32, status: 'available' },
    studentsTotal: { value: 730, status: 'available' },
    doctoralInstructors: { value: 17, status: 'available' },
    academicPositionInstructors: { value: 15, status: 'available' },
    academicPositionBreakdown: {
      professor: { value: 1, status: 'available' },
      associateProfessor: { value: 4, status: 'available' },
      assistantProfessor: { value: 10, status: 'available' },
      lecturer: { value: 17, status: 'available' },
    },
    studentBreakdown: {
      firstYear: { value: 202, status: 'available' },
      continuing: { value: 380, status: 'available' },
      graduatingCohort: { value: 148, status: 'available' },
    },
    publications: [
      { categoryTh: 'บทความวารสารนานาชาติ (ฐานข้อมูลสากล)', count: { value: 18, status: 'available' } },
      { categoryTh: 'บทความวารสารระดับชาติ (TCI)', count: { value: 9, status: 'available' } },
      { categoryTh: 'การประชุมวิชาการระดับนานาชาติ/ชาติ', count: { value: 15, status: 'available' } },
      { categoryTh: 'งานสร้างสรรค์ / สิทธิบัตร / อนุสิทธิบัตร', count: { value: 2, status: 'available' } },
    ],
    indicatorMeasurements: [
      { indicatorId: 'IND-01', actual: 53.1, target: 52.0, status: 'available', sourceLabelTh: 'demo_inst_eng_2567.xlsx', updatedAtTh: '21 ก.ย. 2567' },
      { indicatorId: 'IND-02', actual: 46.9, target: 45.0, status: 'available', sourceLabelTh: 'demo_inst_eng_2567.xlsx', updatedAtTh: '21 ก.ย. 2567' },
      { indicatorId: 'IND-03', actual: 44, target: 45, status: 'available', sourceLabelTh: 'demo_pub_eng_2567.csv', updatedAtTh: '19 ก.ย. 2567' },
      { indicatorId: 'IND-04', actual: 86.1, target: 86.0, status: 'available', sourceLabelTh: 'demo_std_eng_2567.csv', updatedAtTh: '17 ก.ย. 2567' },
      { indicatorId: 'IND-05', actual: 4.15, target: 4.05, status: 'available', sourceLabelTh: 'demo_emp_eng_2567.csv', updatedAtTh: '15 ก.ย. 2567' },
      { indicatorId: 'IND-06', actual: 'ดี (ตัวอย่าง)', target: null, status: 'available', sourceLabelTh: 'demo_qa_eng_2567.xlsx', updatedAtTh: '12 ก.ย. 2567' },
    ],
    dataSources: [
      { id: 'DS-1', categoryTh: 'ข้อมูลรวมปี 2567', demoSourceFile: 'demo_eng_2567.xlsx', importModeTh: 'Excel ตัวอย่าง', updatedAtTh: '21 ก.ย. 2567', status: 'available', noteTh: 'ปีการศึกษาย้อนหลัง (Demo)' },
    ],
    lastUpdatedTh: '21 ก.ย. 2567',
  }),

  // ===================== ENG-ENV-02 (Deliberately rich with zero, pending, missing, not_applicable) =====================
  buildProfile('ENG-ENV-02', 2569, {
    instructorsTotal: { value: 9, status: 'available' },
    studentsTotal: { value: 36, status: 'available' },
    doctoralInstructors: { value: 7, status: 'available' },
    academicPositionInstructors: { value: 5, status: 'available' },
    academicPositionBreakdown: {
      professor: { value: 0, status: 'zero', noteTh: 'ตรวจสอบแล้ว — ไม่มีตำแหน่ง ศ.' },
      associateProfessor: { value: 2, status: 'available' },
      assistantProfessor: { value: 3, status: 'available' },
      lecturer: { value: 4, status: 'available' },
    },
    studentBreakdown: {
      firstYear: { value: 20, status: 'available' },
      continuing: { value: 16, status: 'available' },
      graduatingCohort: { value: 0, status: 'zero', noteTh: 'ตรวจสอบแล้ว — ยังไม่มีรุ่นที่สำเร็จการศึกษาในปี 2569' },
    },
    publications: [
      { categoryTh: 'บทความวารสารนานาชาติ (ฐานข้อมูลสากล)', count: { value: 0, status: 'zero', noteTh: 'ตรวจสอบแล้ว — ค่าจริงคือ 0 ในปี 2569' } },
      { categoryTh: 'บทความวารสารระดับชาติ (TCI)', count: { value: 0, status: 'zero', noteTh: 'ตรวจสอบแล้ว — ค่าจริงคือ 0 ในปี 2569' } },
      { categoryTh: 'การประชุมวิชาการระดับนานาชาติ/ชาติ', count: { value: null, status: 'pending', noteTh: 'รอตรวจสอบเอกสารยืนยัน' } },
      { categoryTh: 'งานสร้างสรรค์ / สิทธิบัตร / อนุสิทธิบัตร', count: { value: null, status: 'missing', noteTh: 'ยังไม่ได้ส่งข้อมูล' } },
    ],
    indicatorMeasurements: [
      { indicatorId: 'IND-01', actual: 77.8, target: 75.0, status: 'available', sourceLabelTh: 'demo_inst_eng_2569.xlsx', updatedAtTh: '11 ธ.ค. 2569' },
      { indicatorId: 'IND-02', actual: 55.6, target: null, status: 'available', sourceLabelTh: 'demo_inst_eng_2569.xlsx', updatedAtTh: '11 ธ.ค. 2569', noteTh: 'หลักสูตรยังไม่ได้กำหนดเป้าหมายเฉพาะ' },
      { indicatorId: 'IND-03', actual: 0, target: 10, status: 'zero', sourceLabelTh: 'demo_pub_eng_2569.csv', updatedAtTh: '09 ธ.ค. 2569', noteTh: 'ยืนยันแล้วว่ามีจำนวนผลงาน 0 เรื่อง (ไม่ใช่ข้อมูลขาดหาย)' },
      { indicatorId: 'IND-04', actual: null, target: null, status: 'not_applicable', sourceLabelTh: 'เกณฑ์เฉพาะระดับ ป.ตรี (Demo)', updatedAtTh: '07 ธ.ค. 2569', noteTh: 'หลักสูตรระดับปริญญาโทไม่ใช้ตัวชี้วัดนี้' },
      { indicatorId: 'IND-05', actual: null, target: null, status: 'not_applicable', sourceLabelTh: 'ยังไม่มีบัณฑิตสำเร็จการศึกษา (Demo)', updatedAtTh: '05 ธ.ค. 2569', noteTh: 'หลักสูตรเปิดใหม่ ยังไม่มีผู้ใช้บัณฑิต' },
      { indicatorId: 'IND-06', actual: null, target: 'ดี', status: 'pending', sourceLabelTh: 'อยู่ระหว่างประเมินรอบแรก (Demo)', updatedAtTh: '02 ธ.ค. 2569' },
    ],
    dataSources: [
      { id: 'DS-1', categoryTh: 'ข้อมูลอาจารย์ประจำหลักสูตร', demoSourceFile: 'demo_inst_eng_2569.xlsx', importModeTh: 'Excel ตัวอย่าง', updatedAtTh: '11 ธ.ค. 2569', status: 'available', noteTh: 'ยืนยันข้อมูลอาจารย์แล้ว (Demo)' },
      { id: 'DS-2', categoryTh: 'ผลงานทางวิชาการ', demoSourceFile: 'demo_pub_eng_2569.csv', importModeTh: 'CSV ตัวอย่าง', updatedAtTh: '09 ธ.ค. 2569', status: 'zero', noteTh: 'ตรวจสอบแล้วพบค่าจริงเป็น 0 เรื่อง' },
      { id: 'DS-3', categoryTh: 'แบบสำรวจผู้ใช้บัณฑิต', demoSourceFile: 'ไม่เกี่ยวข้องในปี 2569', importModeTh: '—', updatedAtTh: '05 ธ.ค. 2569', status: 'not_applicable', noteTh: 'ยังไม่มีบัณฑิตรุ่นแรก' },
    ],
    lastUpdatedTh: '11 ธ.ค. 2569',
  }),
  buildProfile('ENG-ENV-02', 2568, {
    instructorsTotal: { value: 8, status: 'available' },
    studentsTotal: { value: 18, status: 'available' },
    doctoralInstructors: { value: 6, status: 'available' },
    academicPositionInstructors: { value: 4, status: 'available' },
    academicPositionBreakdown: {
      professor: { value: 0, status: 'zero' },
      associateProfessor: { value: 1, status: 'available' },
      assistantProfessor: { value: 3, status: 'available' },
      lecturer: { value: 4, status: 'available' },
    },
    studentBreakdown: {
      firstYear: { value: 18, status: 'available' },
      continuing: { value: 0, status: 'zero' },
      graduatingCohort: { value: 0, status: 'zero' },
    },
    publications: [
      { categoryTh: 'บทความวารสารนานาชาติ (ฐานข้อมูลสากล)', count: { value: 4, status: 'available' } },
      { categoryTh: 'บทความวารสารระดับชาติ (TCI)', count: { value: 2, status: 'available' } },
      { categoryTh: 'การประชุมวิชาการระดับนานาชาติ/ชาติ', count: { value: 3, status: 'available' } },
      { categoryTh: 'งานสร้างสรรค์ / สิทธิบัตร / อนุสิทธิบัตร', count: { value: 0, status: 'zero' } },
    ],
    indicatorMeasurements: [
      { indicatorId: 'IND-01', actual: 75.0, target: 70.0, status: 'available', sourceLabelTh: 'demo_inst_eng_2568.xlsx', updatedAtTh: '16 ก.ย. 2568' },
      { indicatorId: 'IND-02', actual: 50.0, target: 50.0, status: 'available', sourceLabelTh: 'demo_inst_eng_2568.xlsx', updatedAtTh: '16 ก.ย. 2568' },
      { indicatorId: 'IND-03', actual: 9, target: 8, status: 'available', sourceLabelTh: 'demo_pub_eng_2568.csv', updatedAtTh: '15 ก.ย. 2568' },
      { indicatorId: 'IND-04', actual: null, target: null, status: 'not_applicable', sourceLabelTh: 'ไม่เกี่ยวข้องกับระดับ ป.โท', updatedAtTh: '13 ก.ย. 2568' },
      { indicatorId: 'IND-05', actual: null, target: null, status: 'not_applicable', sourceLabelTh: 'ยังไม่มีบัณฑิต', updatedAtTh: '11 ก.ย. 2568' },
      { indicatorId: 'IND-06', actual: null, target: null, status: 'missing', sourceLabelTh: 'ยังไม่มีผลประเมิน (Demo)', updatedAtTh: '—' },
    ],
    dataSources: [
      { id: 'DS-1', categoryTh: 'ข้อมูลหลักสูตรเปิดใหม่ 2568', demoSourceFile: 'demo_eng_env_2568.xlsx', importModeTh: 'Excel ตัวอย่าง', updatedAtTh: '16 ก.ย. 2568', status: 'available', noteTh: 'ปีแรกที่เปิดรับนักศึกษา (Demo)' },
    ],
    lastUpdatedTh: '16 ก.ย. 2568',
  }),
  buildProfile('ENG-ENV-02', 2567, {
    instructorsTotal: { value: null, status: 'not_applicable', noteTh: 'หลักสูตรยังไม่เปิดรับนักศึกษาในปี 2567' },
    studentsTotal: { value: null, status: 'not_applicable', noteTh: 'หลักสูตรยังไม่เปิดรับนักศึกษาในปี 2567' },
    doctoralInstructors: { value: null, status: 'not_applicable' },
    academicPositionInstructors: { value: null, status: 'not_applicable' },
    academicPositionBreakdown: {
      professor: { value: null, status: 'not_applicable' },
      associateProfessor: { value: null, status: 'not_applicable' },
      assistantProfessor: { value: null, status: 'not_applicable' },
      lecturer: { value: null, status: 'not_applicable' },
    },
    studentBreakdown: {
      firstYear: { value: null, status: 'not_applicable' },
      continuing: { value: null, status: 'not_applicable' },
      graduatingCohort: { value: null, status: 'not_applicable' },
    },
    publications: [
      { categoryTh: 'บทความวารสารนานาชาติ (ฐานข้อมูลสากล)', count: { value: null, status: 'not_applicable' } },
      { categoryTh: 'บทความวารสารระดับชาติ (TCI)', count: { value: null, status: 'not_applicable' } },
      { categoryTh: 'การประชุมวิชาการระดับนานาชาติ/ชาติ', count: { value: null, status: 'not_applicable' } },
      { categoryTh: 'งานสร้างสรรค์ / สิทธิบัตร / อนุสิทธิบัตร', count: { value: null, status: 'not_applicable' } },
    ],
    indicatorMeasurements: [
      { indicatorId: 'IND-01', actual: null, target: null, status: 'not_applicable', sourceLabelTh: 'ยังไม่เปิดสอนในปี 2567', updatedAtTh: '—' },
      { indicatorId: 'IND-02', actual: null, target: null, status: 'not_applicable', sourceLabelTh: 'ยังไม่เปิดสอนในปี 2567', updatedAtTh: '—' },
      { indicatorId: 'IND-03', actual: null, target: null, status: 'not_applicable', sourceLabelTh: 'ยังไม่เปิดสอนในปี 2567', updatedAtTh: '—' },
      { indicatorId: 'IND-04', actual: null, target: null, status: 'not_applicable', sourceLabelTh: 'ยังไม่เปิดสอนในปี 2567', updatedAtTh: '—' },
      { indicatorId: 'IND-05', actual: null, target: null, status: 'not_applicable', sourceLabelTh: 'ยังไม่เปิดสอนในปี 2567', updatedAtTh: '—' },
      { indicatorId: 'IND-06', actual: null, target: null, status: 'not_applicable', sourceLabelTh: 'ยังไม่เปิดสอนในปี 2567', updatedAtTh: '—' },
    ],
    dataSources: [
      { id: 'DS-1', categoryTh: 'สถานะหลักสูตรปี 2567', demoSourceFile: 'ไม่เกี่ยวข้อง', importModeTh: '—', updatedAtTh: '—', status: 'not_applicable', noteTh: 'หลักสูตรเริ่มเปิดรับนักศึกษาปีการศึกษา 2568' },
    ],
    lastUpdatedTh: '— (ยังไม่เปิดสอนในปี 2567)',
  }),
];

export function getFacultyById(facultyId: string): FacultyRecord | undefined {
  return FACULTIES.find((f) => f.id === facultyId);
}

export function getCurriculumById(curriculumId: string): CurriculumRecord | undefined {
  return CURRICULA.find((c) => c.id === curriculumId);
}

export function getIndicatorById(indicatorId: string): IndicatorDefinition | undefined {
  return INDICATORS.find((i) => i.id === indicatorId);
}

export function getFacultyYearSummary(
  facultyId: string,
  year: AcademicYearBE
): FacultyYearSummary | undefined {
  return FACULTY_YEAR_SUMMARIES.find((item) => item.facultyId === facultyId && item.year === year);
}

export function getCurriculumYearProfile(
  curriculumId: string,
  year: AcademicYearBE
): CurriculumYearProfile | undefined {
  return CURRICULUM_YEAR_PROFILES.find(
    (item) => item.curriculumId === curriculumId && item.year === year
  );
}

export function formatMetricValue(
  value: number | string | null,
  unitTh?: string
): string {
  if (value === null || value === undefined) {
    return '—';
  }
  if (typeof value === 'number') {
    const formatted = Number.isInteger(value)
      ? value.toLocaleString('th-TH')
      : value.toLocaleString('th-TH', { minimumFractionDigits: 1, maximumFractionDigits: 2 });
    return unitTh ? `${formatted} ${unitTh}` : formatted;
  }
  return value;
}
