
import { useState } from 'react';

import {
  ClipboardList,
  Clock,
  CheckCircle2,
  Building2,
  Users,
  LayoutDashboard,
  AlertTriangle,
  Activity,
  Bell,
  ArrowUpRight,
  FileText,
  LogOut,
  UserCircle,
  Tags,
} from 'lucide-react';

import AdminUserManagement from '../components/AdminUserManagement';
import AdminDepartmentManagement from '../components/AdminDepartmentManagement';
import AdminComplaintCategoryManagement from '../components/AdminComplaintCategoryManagement';

interface AdminDashboardProps {
  profile: {
    name: string;
    email: string;
    role: string;
    department: string;
  };
  onLogout: () => void;
}

type AdminView =
  | 'dashboard'
  | 'users'
  | 'departments'
  | 'categories';

const stats = [
  {
    title: 'Total Complaints',
    value: '0',
    description: 'All reported issues',
    icon: ClipboardList,
    color: '#2563eb',
    background: '#eff6ff',
  },
  {
    title: 'Pending Complaints',
    value: '0',
    description: 'Awaiting assignment',
    icon: Clock,
    color: '#d97706',
    background: '#fffbeb',
  },
  {
    title: 'In Progress',
    value: '0',
    description: 'Currently being resolved',
    icon: Activity,
    color: '#7c3aed',
    background: '#f5f3ff',
  },
  {
    title: 'Resolved',
    value: '0',
    description: 'Successfully completed',
    icon: CheckCircle2,
    color: '#059669',
    background: '#ecfdf5',
  },
];

const quickActions = [
  {
    title: 'Manage Users',
    description: 'View and manage campus users',
    icon: Users,
  },
  {
    title: 'Infrastructure',
    description: 'Manage buildings and facilities',
    icon: Building2,
  },
  {
    title: 'Departments',
    description: 'Manage campus departments',
    icon: LayoutDashboard,
  },
  {
    title: 'Complaint Categories',
    description: 'Create categories and assign departments',
    icon: Tags,
  },
  {
    title: 'View Complaints',
    description: 'Review reported issues',
    icon: AlertTriangle,
  },
];

export default function AdminDashboard({
  profile,
  onLogout,
}: AdminDashboardProps) {
  const [activeView, setActiveView] = useState<AdminView>('dashboard');

  // Open User Management.
  if (activeView === 'users') {
    return (
      <AdminUserManagement
        onBack={() => setActiveView('dashboard')}
      />
    );
  }

  // Open Department Management.
  if (activeView === 'departments') {
    return (
      <AdminDepartmentManagement
        onBack={() => setActiveView('dashboard')}
      />
    );
  }

  // Open Complaint Category Management.
  if (activeView === 'categories') {
    return (
      <AdminComplaintCategoryManagement
        onBack={() => setActiveView('dashboard')}
      />
    );
  }

  return (
    <div style={styles.page}>
      {/* Header */}
      <header style={styles.header}>
        <div>
          <p style={styles.eyebrow}>CAMPUS MANAGEMENT</p>

          <h1 style={styles.heading}>Admin Dashboard</h1>

          <p style={styles.subtitle}>
            Monitor campus infrastructure and maintenance activities.
          </p>
        </div>

        <div style={styles.headerActions}>
          <button
            type="button"
            style={styles.notification}
            title="Notifications"
          >
            <Bell size={19} />
          </button>

          <div style={styles.account}>
            <UserCircle size={21} />

            <div>
              <strong>{profile.name}</strong>
              <span>{profile.role}</span>
            </div>
          </div>

          <button
            type="button"
            style={styles.logoutButton}
            onClick={onLogout}
          >
            <LogOut size={17} />
            Logout
          </button>
        </div>
      </header>

      {/* Welcome Section */}
      <section style={styles.welcome}>
        <div>
          <p style={styles.welcomeLabel}>
            SMART CAMPUS MANAGEMENT SYSTEM
          </p>

          <h2 style={styles.welcomeTitle}>
            Welcome, {profile.name}!
          </h2>

          <p style={styles.welcomeText}>
            Manage infrastructure, monitor complaints and coordinate
            maintenance operations from one place.
          </p>
        </div>

        <div style={styles.welcomeIcon}>
          <Building2 size={58} />
        </div>
      </section>

      {/* Campus Overview */}
      <section style={styles.section}>
        <div style={styles.sectionHeader}>
          <div>
            <h2 style={styles.sectionTitle}>Campus Overview</h2>

            <p style={styles.sectionDescription}>
              Current complaint management statistics
            </p>
          </div>

          <span style={styles.liveLabel}>MVP PREVIEW</span>
        </div>

        <div style={styles.statsGrid}>
          {stats.map((stat) => {
            const Icon = stat.icon;

            return (
              <article key={stat.title} style={styles.statCard}>
                <div
                  style={{
                    ...styles.statIcon,
                    background: stat.background,
                    color: stat.color,
                  }}
                >
                  <Icon size={22} />
                </div>

                <p style={styles.statTitle}>{stat.title}</p>

                <h3 style={styles.statValue}>{stat.value}</h3>

                <p style={styles.statDescription}>
                  {stat.description}
                </p>
              </article>
            );
          })}
        </div>
      </section>

      {/* Quick Actions */}
      <section style={styles.section}>
        <div style={styles.sectionHeader}>
          <div>
            <h2 style={styles.sectionTitle}>Quick Actions</h2>

            <p style={styles.sectionDescription}>
              Access important administration modules
            </p>
          </div>
        </div>

        <div style={styles.actionsGrid}>
          {quickActions.map((action) => {
            const Icon = action.icon;

            return (
              <button
                key={action.title}
                type="button"
                style={styles.actionCard}
                onClick={() => {
                  if (action.title === 'Manage Users') {
                    setActiveView('users');
                  } else if (action.title === 'Departments') {
                    setActiveView('departments');
                  } else if (action.title === 'Complaint Categories') {
                    setActiveView('categories');
                  }
                }}
              >
                <div style={styles.actionIcon}>
                  <Icon size={22} />
                </div>

                <div style={{ flex: 1, textAlign: 'left' }}>
                  <h3 style={styles.actionTitle}>
                    {action.title}
                  </h3>

                  <p style={styles.actionDescription}>
                    {action.description}
                  </p>
                </div>

                <ArrowUpRight size={18} color="#64748b" />
              </button>
            );
          })}
        </div>
      </section>

      {/* Recent Complaints */}
      <section style={styles.section}>
        <div style={styles.sectionHeader}>
          <div>
            <h2 style={styles.sectionTitle}>Recent Complaints</h2>

            <p style={styles.sectionDescription}>
              Latest infrastructure-related reports
            </p>
          </div>

          <button type="button" style={styles.viewButton}>
            View All
          </button>
        </div>

        <div style={styles.emptyState}>
          <div style={styles.emptyIcon}>
            <FileText size={30} />
          </div>

          <h3 style={styles.emptyTitle}>No complaints yet</h3>

          <p style={styles.emptyText}>
            Complaints submitted by students and staff will appear here.
          </p>
        </div>
      </section>

      {/* Account Information */}
      <section style={styles.accountDetails}>
        <h3>Account Information</h3>

        <p>
          <strong>Name:</strong> {profile.name}
        </p>

        <p>
          <strong>Email:</strong> {profile.email}
        </p>

        <p>
          <strong>Role:</strong> {profile.role}
        </p>

        <p>
          <strong>Department:</strong> {profile.department}
        </p>
      </section>

      {/* Footer */}
      <footer style={styles.footer}>
        <span>Smart Campus · Administration Portal</span>

        <span>Logged in as {profile.email}</span>
      </footer>
    </div>
  );
}

// Dashboard styles.
const styles: Record<string, React.CSSProperties> = {
  page: {
    padding: '32px',
    maxWidth: '1450px',
    margin: '0 auto',
    color: '#172b4d',
  },

  header: {
    display: 'flex',
    justifyContent: 'space-between',
    alignItems: 'center',
    flexWrap: 'wrap',
    gap: '20px',
    marginBottom: '28px',
  },

  headerActions: {
    display: 'flex',
    alignItems: 'center',
    gap: '12px',
    flexWrap: 'wrap',
  },

  account: {
    display: 'flex',
    alignItems: 'center',
    gap: '9px',
    padding: '8px 12px',
    background: '#fff',
    border: '1px solid #e2e8f0',
    borderRadius: '10px',
  },

  eyebrow: {
    color: '#2563eb',
    fontSize: '11px',
    fontWeight: 700,
    letterSpacing: '1.5px',
    margin: '0 0 8px',
  },

  heading: {
    fontSize: '29px',
    fontWeight: 750,
    margin: 0,
  },

  subtitle: {
    color: '#64748b',
    marginTop: '8px',
    fontSize: '14px',
  },

  notification: {
    width: '44px',
    height: '44px',
    background: '#fff',
    border: '1px solid #e2e8f0',
    borderRadius: '12px',
    color: '#334155',
    cursor: 'pointer',
  },

  logoutButton: {
    display: 'flex',
    alignItems: 'center',
    gap: '8px',
    padding: '12px 16px',
    border: '1px solid #fecaca',
    borderRadius: '10px',
    background: '#fff',
    color: '#dc2626',
    cursor: 'pointer',
    fontWeight: 600,
  },

  welcome: {
    background: 'linear-gradient(115deg, #17365d, #2563a6)',
    borderRadius: '18px',
    padding: '32px',
    color: '#fff',
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: '34px',
    gap: '20px',
  },

  welcomeLabel: {
    fontSize: '11px',
    letterSpacing: '1.5px',
    fontWeight: 700,
    color: '#bfdbfe',
  },

  welcomeTitle: {
    fontSize: '25px',
    margin: '12px 0',
  },

  welcomeText: {
    color: '#dbeafe',
    fontSize: '14px',
    maxWidth: '580px',
    lineHeight: 1.7,
  },

  welcomeIcon: {
    opacity: 0.8,
    padding: '22px',
    background: '#ffffff18',
    borderRadius: '18px',
  },

  section: {
    marginBottom: '34px',
  },

  sectionHeader: {
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: '18px',
  },

  sectionTitle: {
    fontSize: '19px',
    margin: 0,
    color: '#172b4d',
  },

  sectionDescription: {
    fontSize: '13px',
    color: '#64748b',
    marginTop: '6px',
  },

  liveLabel: {
    fontSize: '10px',
    color: '#2563eb',
    background: '#eff6ff',
    padding: '7px 11px',
    borderRadius: '20px',
    fontWeight: 700,
  },

  statsGrid: {
    display: 'grid',
    gridTemplateColumns: 'repeat(auto-fit, minmax(205px, 1fr))',
    gap: '18px',
  },

  statCard: {
    background: '#fff',
    padding: '22px',
    borderRadius: '14px',
    border: '1px solid #e8edf4',
  },

  statIcon: {
    width: '43px',
    height: '43px',
    borderRadius: '12px',
    display: 'grid',
    placeItems: 'center',
    marginBottom: '16px',
  },

  statTitle: {
    fontSize: '13px',
    color: '#64748b',
  },

  statValue: {
    fontSize: '29px',
    margin: '8px 0',
  },

  statDescription: {
    fontSize: '12px',
    color: '#94a3b8',
  },

  actionsGrid: {
    display: 'grid',
    gridTemplateColumns: 'repeat(auto-fit, minmax(235px, 1fr))',
    gap: '15px',
  },

  actionCard: {
    display: 'flex',
    alignItems: 'center',
    gap: '13px',
    background: '#fff',
    border: '1px solid #e8edf4',
    borderRadius: '13px',
    padding: '18px',
    cursor: 'pointer',
    color: '#172b4d',
  },

  actionIcon: {
    background: '#eff6ff',
    color: '#2563eb',
    padding: '12px',
    borderRadius: '11px',
  },

  actionTitle: {
    fontSize: '14px',
    margin: '0 0 5px',
  },

  actionDescription: {
    fontSize: '11px',
    color: '#64748b',
    margin: 0,
  },

  viewButton: {
    border: 'none',
    background: 'transparent',
    color: '#2563eb',
    cursor: 'pointer',
    fontWeight: 600,
  },

  emptyState: {
    textAlign: 'center',
    background: '#fff',
    border: '1px solid #e8edf4',
    borderRadius: '14px',
    padding: '40px 20px',
  },

  emptyIcon: {
    color: '#94a3b8',
    marginBottom: '12px',
  },

  emptyTitle: {
    fontSize: '16px',
    margin: '8px 0',
  },

  emptyText: {
    color: '#64748b',
    fontSize: '13px',
  },

  accountDetails: {
    background: '#fff',
    border: '1px solid #e8edf4',
    borderRadius: '14px',
    padding: '22px',
    marginBottom: '30px',
    lineHeight: 1.8,
  },

  footer: {
    display: 'flex',
    justifyContent: 'space-between',
    flexWrap: 'wrap',
    gap: '12px',
    borderTop: '1px solid #e2e8f0',
    paddingTop: '20px',
    color: '#94a3b8',
    fontSize: '12px',
  },
};
