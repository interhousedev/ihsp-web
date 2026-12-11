"use client"

import { getApiClient, type StudentAchievementsResponse } from "@ihsp/api"
import { useQuery } from "@tanstack/react-query"

export function fetchMyAchievements(): Promise<StudentAchievementsResponse> {
  return getApiClient().get<StudentAchievementsResponse>("/v1/admission/me/achievements")
}

export function fetchStudentAchievements(studentId: string): Promise<StudentAchievementsResponse> {
  return getApiClient().get<StudentAchievementsResponse>(
    `/v1/admission/students/${encodeURIComponent(studentId)}/achievements`,
  )
}

export function useMyAchievements() {
  return useQuery({ queryKey: ["admission", "me", "achievements"], queryFn: fetchMyAchievements })
}

export function useStudentAchievements(studentId: string) {
  return useQuery({
    queryKey: ["admission", "students", studentId, "achievements"],
    queryFn: () => fetchStudentAchievements(studentId),
    enabled: studentId !== "",
  })
}
