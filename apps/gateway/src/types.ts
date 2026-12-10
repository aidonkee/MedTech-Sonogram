// Контракт шлюза для мобильного приложения. Только типы, без импортов — приложение импортирует этот файл через `import type`.
export type Role = 'patient' | 'doctor';
export type ClinicLink = { clinicId: string; clinicName: string; role: Role; mydocId: number };
export type Me = { id: number; phone: string; name: string | null; hasPassword: boolean; links: ClinicLink[] };
export type AuthResponse = { token: string; me: Me };
export type OtpResponse = { sent: true; demoCode?: string };

export type Branch = { id: number; name: string };
export type BookingService = { id: number; name: string; category: string; cost: number; duration: number; firstDate: string | null };
export type Staff = { id: number; name: string; position: string; cost: number | null; duration: number | null };
export type Slots = { date: string | null; dates: string[]; times: string[] };

export type Appointment = {
  id: number; clinicId: string; branchId: number; branchName: string; date: string; timeFrom: string; timeTo: string;
  doctorId: number; doctorName: string; services: { id: number; name: string }[]; cost: number;
  status: number; statusText: string; active: boolean; upcoming: boolean; patientId: number; patientName?: string;
};
export type MedRecord = {
  id: string; source: 'mydoc' | 'app'; date: string; doctorName: string; branchName: string; title: string;
  sections: { title: string; text: string }[]; pending: boolean; appointmentId?: number | null;
};
export type Payment = { id: number; date: string; amount: number; kind: string; checkUrl: string | null; appointmentId: number };
export type PatientProfile = { id: number; fio: string; dob: string; sex: number; phone: string; iin: string; branchName: string };
export type PatientCard = PatientProfile & { appointments: Appointment[]; records: MedRecord[] };
export type ScheduleDay = { date: string; work: { branchId: number; branchName: string; from: string; to: string }[]; appointments: Appointment[] };
export type Notice = { id: number; date: string; text: string; appointmentId: number };

export type TemplateField = { id: string; label: string; type: 'text' | 'textarea' | 'select'; required?: boolean; options?: string[]; placeholder?: string };
export type Template = { id: string; title: string; fields: TemplateField[] };
export type Protocol = { id: number; templateId: string; patientId: number; appointmentId: number | null; values: Record<string, string>; status: 'pending' | 'synced' };
export type ClinicInfo = { id: string; name: string; branches: Branch[] };
