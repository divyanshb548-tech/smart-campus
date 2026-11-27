
import { useState, type FormEvent } from 'react';
import { auth } from '../lib/firebase';
import {
  UserPlus,
  ArrowLeft,
  ShieldCheck,
  CheckCircle2,
  AlertCircle,
  Loader2,
} from 'lucide-react';

interface AdminUserManagementProps {
  onBack: () => void;
}

const API_BASE_URL = import.meta.env.VITE_API_BASE_URL;

export default function AdminUserManagement({
  onBack,
}: AdminUserManagementProps) {
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [role, setRole] = useState('department_coordinator');
  const [department, setDepartment] = useState('');
  const [loading, setLoading] = useState(false);
  const [success, setSuccess] = useState('');
  const [error, setError] = useState('');

  const handleCreateUser = async (
    e: FormEvent<HTMLFormElement>
  ) => {
    e.preventDefault();

    setSuccess('');
    setError('');
    setLoading(true);

    try {
      const currentUser = auth.currentUser;

      if (!currentUser) {
        throw new Error('Please sign in again.');
      }

      const token = await currentUser.getIdToken();

      const response = await fetch(`${API_BASE_URL}/admin/users`, {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${token}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          name,
          email,
          password,
          role,
          department,
        }),
      });

      const result = await response.json();

      if (!response.ok || !result.success) {
        throw new Error(
          result.message || 'Unable to create account.'
        );
      }

      setSuccess(
        `Account created successfully for ${result.user.name}.`
      );

      setName('');
      setEmail('');
      setPassword('');
      setRole('department_coordinator');
      setDepartment('');

    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : 'Something went wrong.'
      );
    } finally {
      setLoading(false);
    }
  };

  return (
    <div style={styles.page}>
      <button onClick={onBack} style={styles.backButton}>
        <ArrowLeft size={18} />
        Back to Dashboard
      </button>

      <div style={styles.heading}>
        <div style={styles.headingIcon}>
          <UserPlus size={25} />
        </div>

        <div>
          <h1 style={styles.title}>User Management</h1>
          <p style={styles.subtitle}>
            Create accounts for internal Smart Campus team members.
          </p>
        </div>
      </div>

      <div style={styles.card}>
        <div style={styles.cardHeading}>
          <ShieldCheck size={22} color="#2563eb" />
          <div>
            <h2 style={styles.cardTitle}>Create Internal Account</h2>
            <p style={styles.cardSubtitle}>
              Assign a role and department to the new team member.
            </p>
          </div>
        </div>

        {success && (
          <div style={styles.success}>
            <CheckCircle2 size={19} />
            {success}
          </div>
        )}

        {error && (
          <div style={styles.error}>
            <AlertCircle size={19} />
            {error}
          </div>
        )}

        <form onSubmit={handleCreateUser}>
          <div style={styles.formGrid}>
            <div style={styles.field}>
              <label style={styles.label}>Full Name</label>
              <input
                style={styles.input}
                type="text"
                placeholder="Enter full name"
                value={name}
                onChange={(e) => setName(e.target.value)}
                minLength={2}
                maxLength={100}
                required
                disabled={loading}
              />
            </div>

            <div style={styles.field}>
              <label style={styles.label}>Email Address</label>
              <input
                style={styles.input}
                type="email"
                placeholder="Enter email address"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                required
                disabled={loading}
              />
            </div>

            <div style={styles.field}>
              <label style={styles.label}>Temporary Password</label>
              <input
                style={styles.input}
                type="password"
                placeholder="Minimum 8 characters"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                minLength={8}
                maxLength={128}
                required
                disabled={loading}
              />
            </div>

            <div style={styles.field}>
              <label style={styles.label}>Account Role</label>
              <select
                style={styles.input}
                value={role}
                onChange={(e) => setRole(e.target.value)}
                disabled={loading}
              >
                <option value="admin">Admin</option>
                <option value="department_coordinator">
                  Department Coordinator
                </option>
                <option value="technician">Technician</option>
              </select>
            </div>

            <div style={styles.field}>
              <label style={styles.label}>Department</label>
              <input
                style={styles.input}
                type="text"
                placeholder="Enter department"
                value={department}
                onChange={(e) => setDepartment(e.target.value)}
                minLength={2}
                maxLength={100}
                required
                disabled={loading}
              />
            </div>
          </div>

          <div style={styles.notice}>
            <ShieldCheck size={18} />
            <p>
              This account will receive the selected internal role.
              Only authorized administrators can create these accounts.
              Share temporary passwords securely and require users to
              change them before regular use.
            </p>
          </div>

          <button
            type="submit"
            disabled={loading}
            style={{
              ...styles.submitButton,
              opacity: loading ? 0.7 : 1,
            }}
          >
            {loading ? (
              <>
                <Loader2 size={18} />
                Creating Account...
              </>
            ) : (
              <>
                <UserPlus size={18} />
                Create Account
              </>
            )}
          </button>
        </form>
      </div>
    </div>
  );
}

const styles: Record<string, React.CSSProperties> = {
  page: {
    padding: '32px',
    maxWidth: '1100px',
    margin: '0 auto',
    color: '#172b4d',
  },
  backButton: {
    display: 'flex',
    alignItems: 'center',
    gap: '8px',
    border: 'none',
    background: 'transparent',
    color: '#2563eb',
    cursor: 'pointer',
    fontWeight: 600,
    marginBottom: '25px',
  },
  heading: {
    display: 'flex',
    alignItems: 'center',
    gap: '15px',
    marginBottom: '30px',
  },
  headingIcon: {
    width: '52px',
    height: '52px',
    borderRadius: '13px',
    background: '#eff6ff',
    color: '#2563eb',
    display: 'grid',
    placeItems: 'center',
  },
  title: {
    margin: 0,
    fontSize: '26px',
  },
  subtitle: {
    margin: '7px 0 0',
    color: '#64748b',
    fontSize: '14px',
  },
  card: {
    background: '#ffffff',
    border: '1px solid #e2e8f0',
    borderRadius: '16px',
    padding: '28px',
    boxShadow: '0 8px 25px rgba(15, 35, 65, 0.05)',
  },
  cardHeading: {
    display: 'flex',
    alignItems: 'center',
    gap: '12px',
    marginBottom: '28px',
  },
  cardTitle: {
    margin: 0,
    fontSize: '19px',
  },
  cardSubtitle: {
    margin: '6px 0 0',
    color: '#64748b',
    fontSize: '13px',
  },
  formGrid: {
    display: 'grid',
    gridTemplateColumns: 'repeat(auto-fit, minmax(240px, 1fr))',
    gap: '22px',
  },
  field: {
    display: 'flex',
    flexDirection: 'column',
    gap: '9px',
  },
  label: {
    fontSize: '13px',
    fontWeight: 600,
    color: '#334155',
  },
  input: {
    width: '100%',
    boxSizing: 'border-box',
    padding: '13px',
    border: '1px solid #dbe3ed',
    borderRadius: '9px',
    fontSize: '14px',
    outline: 'none',
    background: '#fff',
    color: '#172b4d',
  },
  notice: {
    display: 'flex',
    alignItems: 'flex-start',
    gap: '11px',
    padding: '15px',
    marginTop: '25px',
    background: '#eff6ff',
    color: '#1e40af',
    borderRadius: '10px',
    fontSize: '12px',
    lineHeight: 1.6,
  },
  success: {
    display: 'flex',
    alignItems: 'center',
    gap: '10px',
    padding: '13px',
    marginBottom: '20px',
    background: '#ecfdf5',
    color: '#047857',
    borderRadius: '9px',
    fontSize: '13px',
  },
  error: {
    display: 'flex',
    alignItems: 'center',
    gap: '10px',
    padding: '13px',
    marginBottom: '20px',
    background: '#fef2f2',
    color: '#b91c1c',
    borderRadius: '9px',
    fontSize: '13px',
  },
  submitButton: {
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    gap: '10px',
    width: '100%',
    padding: '14px',
    marginTop: '25px',
    border: 'none',
    borderRadius: '9px',
    background: '#17365c',
    color: '#ffffff',
    fontSize: '14px',
    fontWeight: 600,
    cursor: 'pointer',
  },
};
