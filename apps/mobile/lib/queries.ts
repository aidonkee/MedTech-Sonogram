import { useQuery } from '@tanstack/react-query';
import { api, type Appointment, type MedRecord, type Notice, type Payment, type PatientCard, type PatientProfile, type Template } from '@/lib/api';
import { useLink } from '@/lib/session';

// Ключи всегда начинаются с clinicId, чтобы данные клиник не смешивались.
export function useAppointments() {
  const { clinicId } = useLink();
  return useQuery({ queryKey: [clinicId, 'appointments'], queryFn: () => api<Appointment[]>(`/p/${clinicId}/appointments`) });
}
export function useRecords() {
  const { clinicId } = useLink();
  return useQuery({ queryKey: [clinicId, 'records'], queryFn: () => api<MedRecord[]>(`/p/${clinicId}/records`) });
}
export function usePayments() {
  const { clinicId } = useLink();
  return useQuery({ queryKey: [clinicId, 'payments'], queryFn: () => api<Payment[]>(`/p/${clinicId}/payments`) });
}
export function useProfile() {
  const { clinicId } = useLink();
  return useQuery({ queryKey: [clinicId, 'profile'], queryFn: () => api<PatientProfile>(`/p/${clinicId}/profile`) });
}
export function useNotifications() {
  const { clinicId, role } = useLink();
  return useQuery({ queryKey: [clinicId, role, 'notifications'], queryFn: () => api<Notice[]>(`/${role[0]}/${clinicId}/notifications`) });
}
export function usePatientCard(id: number) {
  const { clinicId } = useLink();
  return useQuery({ queryKey: [clinicId, 'patient', id], queryFn: () => api<PatientCard>(`/d/${clinicId}/patients/${id}`) });
}
export const useTemplates = () => useQuery({ queryKey: ['templates'], queryFn: () => api<Template[]>('/templates'), staleTime: Infinity });
