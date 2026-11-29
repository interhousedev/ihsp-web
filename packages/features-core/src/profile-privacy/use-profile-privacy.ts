"use client"

import {
  getMeProfilePrivacyQuery,
  postMeProfileInterestsImport,
  profilePrivacyKey,
  putMeProfilePrivacy,
  type ProfilePrivacy,
  type ProfilePrivacyIn,
} from "@ihsp/api"
import { hasRole, useSession } from "@ihsp/auth"
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query"

/** The student's own privacy choices; other roles never ask (the server answers 403 for them). */
export function useProfilePrivacy() {
  const { session } = useSession()
  const isStudent = !!session && hasRole(session.user.roles, "student")
  return useQuery({ ...getMeProfilePrivacyQuery(), enabled: isStudent })
}

export function useSaveProfilePrivacy() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: (body: ProfilePrivacyIn) => putMeProfilePrivacy(body),
    onSuccess: (saved: ProfilePrivacy) => queryClient.setQueryData(profilePrivacyKey(), saved),
  })
}

export function useImportInterests() {
  return useMutation({ mutationFn: () => postMeProfileInterestsImport() })
}

export function toPrivacyIn(value: ProfilePrivacy): ProfilePrivacyIn {
  const { confirmed_at: _confirmed, ...rest } = value
  return rest
}
