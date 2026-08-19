import { createClient } from '@supabase/supabase-js'

const supabaseUrl = import.meta.env.VITE_SUPABASE_URL
const supabaseAnonKey = import.meta.env.VITE_SUPABASE_ANON_KEY

export const isSupabaseConfigured = () => Boolean(supabaseUrl && supabaseAnonKey)

export const supabase = isSupabaseConfigured() ? createClient(supabaseUrl, supabaseAnonKey) : null

export async function fetchRemoteData() {
  if (!supabase) {
    return { machines: [], users: [] }
  }

  try {
    const [{ data: machineData, error: machineError }, { data: userData, error: userError }] =
      await Promise.all([
        supabase.from('machines').select('*').order('created_at', { ascending: false }),
        supabase.from('users').select('*').order('created_at', { ascending: false }),
      ])

    if (machineError) {
      console.error('Supabase machine query failed:', machineError)
    }

    if (userError) {
      console.error('Supabase user query failed:', userError)
    }

    return {
      machines: machineData ?? [],
      users: userData ?? [],
    }
  } catch (error) {
    console.error('Unable to fetch remote data:', error)
    return { machines: [], users: [] }
  }
}

export async function fetchRemoteEvents() {
  if (!supabase) {
    return []
  }

  try {
    const { data, error } = await supabase
      .from('machine_events')
      .select('*')
      .order('created_at', { ascending: false })

    if (error) {
      console.error('Supabase journal query failed:', error)
    }

    return (data ?? []).map((entry) => ({
      id: entry.id,
      machineId: entry.machine_id,
      userId: entry.user_id,
      userName: entry.user_name,
      operatingHours: entry.operating_hours,
      comment: entry.comments,
      createdAt: entry.created_at,
    }))
  } catch (error) {
    console.error('Unable to fetch remote events:', error)
    return []
  }
}

export async function saveMachinesToRemote(machines) {
  if (!supabase) {
    return
  }

  try {
    const { error } = await supabase.from('machines').upsert(
      machines.map((machine) => ({
        id: machine.id,
        name: machine.name,
        location: machine.location,
        created_at: machine.created_at ?? new Date().toISOString(),
      })),
      { onConflict: 'id' },
    )

    if (error) {
      console.error('Unable to save machines remotely:', error)
    }
  } catch (error) {
    console.error('Unable to save machines remotely:', error)
  }
}

export async function saveUsersToRemote(users) {
  if (!supabase) {
    return
  }

  try {
    const { error } = await supabase.from('users').upsert(
      users.map((user) => ({
        id: user.id,
        full_name: user.fullName,
        email: user.email,
        username: user.username ?? user.email,
        password: user.password ?? '',
        role: user.role,
        created_at: user.created_at ?? new Date().toISOString(),
      })),
      { onConflict: 'id' },
    )

    if (error) {
      console.error('Unable to save users remotely:', error)
    }
  } catch (error) {
    console.error('Unable to save users remotely:', error)
  }
}

export async function saveMachineEventsToRemote(events) {
  if (!supabase) {
    return
  }

  try {
    const { error } = await supabase.from('machine_events').upsert(
      events.map((event) => ({
        id: event.id,
        machine_id: event.machineId,
        user_id: event.userId,
        user_name: event.userName,
        operating_hours: event.operatingHours,
        comments: event.comment,
        created_at: event.createdAt ?? new Date().toISOString(),
      })),
      { onConflict: 'id' },
    )

    if (error) {
      console.error('Unable to save machine events remotely:', error)
    }
  } catch (error) {
    console.error('Unable to save machine events remotely:', error)
  }
}

export async function deleteMachineEventFromRemote(id) {
  if (!supabase) {
    return
  }

  try {
    const { error } = await supabase.from('machine_events').delete().eq('id', id)

    if (error) {
      console.error('Unable to delete machine event remotely:', error)
    }
  } catch (error) {
    console.error('Unable to delete machine event remotely:', error)
  }
}
