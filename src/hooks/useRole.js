import { useState, useEffect } from 'react'
import { supabase, getCurrentUserProfile } from '../lib/supabase'

export function useRole() {
  const [role, setRole] = useState(null)
  const [areaOfficeId, setAreaOfficeId] = useState(null)
  const [userId, setUserId] = useState(null)
  const [user, setUser] = useState(null)
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    let mounted = true

    async function fetchProfile() {
      const profile = await getCurrentUserProfile()
      console.log('PROFILE FETCHED:', profile)
      if (!mounted) return

      if (profile) {
        setRole(profile.role)
        setAreaOfficeId(profile.area_office_id)
        setUserId(profile.id)
        setUser(profile)
      } else {
        setRole(null)
        setAreaOfficeId(null)
        setUserId(null)
        setUser(null)
      }
      setLoading(false)
    }

    supabase.auth.getSession().then(({ data: { session } }) => {
      if (!mounted) return
      if (session) {
        fetchProfile()
      } else {
        setLoading(false)
      }
    })

    const { data: listener } = supabase.auth.onAuthStateChange((event) => {
      if (!mounted) return
      if (event === 'SIGNED_OUT') {
        setRole(null)
        setAreaOfficeId(null)
        setUserId(null)
        setUser(null)
        setLoading(false)
      } else if (event === 'SIGNED_IN') {
        fetchProfile()
      }
    })

    return () => {
      mounted = false
      listener.subscription.unsubscribe()
    }
  }, [])

  return { role, areaOfficeId, userId, user, loading }
}