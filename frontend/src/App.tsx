
import { useEffect, useState } from 'react';

import {
  onAuthStateChanged,
  signOut,
  type User,
} from 'firebase/auth';

import { auth } from './lib/firebase';

import Login from './pages/Login';
import AdminDashboard from './pages/AdminDashboard';
import CoordinatorDashboard from './pages/CoordinatorDashboard';
import TechnicianDashboard from './pages/TechnicianDashboard';
import ComplaintPortal from './components/ComplaintPortal';

interface UserProfile {
  name: string;
  email: string;
  role: string;
  department: string;
  status: string;
}

const API_BASE_URL = import.meta.env.VITE_API_BASE_URL;

export default function App() {
  const [user, setUser] = useState<User | null>(null);
  const [profile, setProfile] = useState<UserProfile | null>(null);
  const [loading, setLoading] = useState(true);
  const [profileError, setProfileError] = useState('');

  useEffect(() => {
    let active = true;

    const unsubscribe = onAuthStateChanged(
      auth,
      async (currentUser) => {
        if (!active) return;

        setUser(currentUser);
        setProfile(null);
        setProfileError('');

        if (!currentUser) {
          setLoading(false);
          return;
        }

        setLoading(true);

        try {
          const token = await currentUser.getIdToken();

          const response = await fetch(
            `${API_BASE_URL}/users/me`,
            {
              method: 'POST',
              headers: {
                Authorization: `Bearer ${token}`,
                'Content-Type': 'application/json',
              },
            }
          );

          const result = await response.json();

          if (!active) return;

          if (!response.ok || !result.success) {
            throw new Error(
              result.message || 'Unable to load your user profile.'
            );
          }

          const userProfile = result.profile as UserProfile;

          if (!userProfile || userProfile.status !== 'active') {
            throw new Error(
              'Your account is inactive or unavailable.'
            );
          }

          setProfile(userProfile);
        } catch (error) {
          console.error('Profile loading failed:', error);

          if (active) {
            setProfileError(
              error instanceof Error
                ? error.message
                : 'Unable to connect to Smart Campus server.'
            );
          }
        } finally {
          if (active) {
            setLoading(false);
          }
        }
      }
    );

    return () => {
      active = false;
      unsubscribe();
    };
  }, []);

  const handleLogout = async () => {
    try {
      await signOut(auth);
      setProfile(null);
      setProfileError('');
    } catch (error) {
      console.error('Logout failed:', error);
    }
  };

  if (loading) {
    return (
      <div style={styles.loading}>
        <h2>Smart Campus</h2>
        <p>Loading your workspace...</p>
      </div>
    );
  }

  if (!user) {
    return <Login onLoginSuccess={() => {}} />;
  }

  if (profileError || !profile) {
    return (
      <div style={styles.errorPage}>
        <h2>Account Access</h2>
        <p>{profileError || 'User profile unavailable.'}</p>

        <button
          onClick={handleLogout}
          style={styles.logoutButton}
        >
          Logout
        </button>
      </div>
    );
  }

  const role = profile.role.toLowerCase().trim();

  // ADMIN DASHBOARD
  if (role === 'admin') {
    return (
      <AdminDashboard
        profile={profile}
        onLogout={handleLogout}
      />
    );
  }

  // DEPARTMENT COORDINATOR DASHBOARD
  if (role === 'department_coordinator') {
    return (
      <CoordinatorDashboard
        profile={profile}
        onLogout={handleLogout}
      />
    );
  }

  // TECHNICIAN DASHBOARD
  if (role === 'technician') {
    return (
      <TechnicianDashboard
        profile={profile}
        onLogout={handleLogout}
      />
    );
  }

  // STUDENT, TEACHER AND COMPLAINANT PORTAL
  if (
    role === 'student' ||
    role === 'teacher' ||
    role === 'complainant'
  ) {
    return (
      <ComplaintPortal
        profile={profile}
        onLogout={handleLogout}
      />
    );
  }

  // UNKNOWN OR UNAUTHORIZED ROLE
  return (
    <div style={styles.errorPage}>
      <h2>Access Restricted</h2>

      <p>
        Your account role is not recognized.
        Please contact the administrator.
      </p>

      <button
        onClick={handleLogout}
        style={styles.logoutButton}
      >
        Logout
      </button>
    </div>
  );
}

const styles: Record<string, React.CSSProperties> = {
  loading: {
    minHeight: '100vh',
    display: 'flex',
    flexDirection: 'column',
    justifyContent: 'center',
    alignItems: 'center',
    color: '#17365d',
  },

  errorPage: {
    minHeight: '100vh',
    display: 'flex',
    flexDirection: 'column',
    justifyContent: 'center',
    alignItems: 'center',
    gap: '12px',
    padding: '24px',
    textAlign: 'center',
  },

  logoutButton: {
    padding: '11px 22px',
    border: 'none',
    borderRadius: '8px',
    background: '#17365d',
    color: '#ffffff',
    cursor: 'pointer',
    fontWeight: 600,
  },
};
