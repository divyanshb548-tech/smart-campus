
import { useCallback, useEffect, useState } from 'react';

import {
  Activity,
  AlertCircle,
  CheckCircle2,
  ClipboardList,
  Clock,
  LogOut,
  MapPin,
  RefreshCw,
  UserCircle,
  Wrench,
  FileText,
  PlayCircle,
  CheckCheck,
} from 'lucide-react';

import { auth } from '../lib/firebase';

const API_BASE_URL = import.meta.env.VITE_API_BASE_URL;

interface TechnicianDashboardProps {
  profile: {
    name: string;
    email: string;
    role: string;
    department: string;
  };
  onLogout: () => void;
}

interface Complaint {
  complaintId: string;
  title: string;
  description: string;
  category: string;
  location: string;
  submittedByName?: string;
  submittedByEmail?: string;
  departmentName?: string | null;
  status: string;
  severity?: string;
  createdAt?: string | {
    _seconds?: number;
    seconds?: number;
  } | null;
  assignedTechnicianName?: string | null;
  resolutionNotes?: string;
  images?: {
    path: string;
    signedUrl: string;
    contentType?: string;
    uploadedAt?: string;
  }[];
}

function formatDate(value: Complaint['createdAt']) {
  if (!value) return 'Date unavailable';

  let date: Date;

  if (typeof value === 'object') {
    const seconds = value._seconds ?? value.seconds;

    if (seconds === undefined) return 'Date unavailable';

    date = new Date(seconds * 1000);
  } else {
    date = new Date(value);
  }

  if (Number.isNaN(date.getTime())) return 'Date unavailable';

  return date.toLocaleString('en-IN', {
    dateStyle: 'medium',
    timeStyle: 'short',
  });
}

function displayStatus(status: string) {
  return status
    .replace(/_/g, ' ')
    .replace(/\b\w/g, (letter) => letter.toUpperCase());
}

function getStatusStyle(status: string): React.CSSProperties {
  switch (status) {
    case 'resolved':
      return { color: '#047857', background: '#d1fae5' };
    case 'in_progress':
      return { color: '#6d28d9', background: '#ede9fe' };
    case 'pending':
      return { color: '#b45309', background: '#fef3c7' };
    default:
      return { color: '#475569', background: '#e2e8f0' };
  }
}

export default function TechnicianDashboard({
  profile,
  onLogout,
}: TechnicianDashboardProps) {
  const [complaints, setComplaints] = useState<Complaint[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState('');
  const [actionMessage, setActionMessage] = useState('');
  const [resolutionNotes, setResolutionNotes] =
    useState<Record<string, string>>({});
  const [savingComplaint, setSavingComplaint] =
    useState<string | null>(null);

  const loadComplaints = useCallback(async (isRefresh = false) => {
    if (isRefresh) {
      setRefreshing(true);
    } else {
      setLoading(true);
    }

    setError('');

    try {
      const currentUser = auth.currentUser;

      if (!currentUser) {
        throw new Error('Your session has expired. Please log in again.');
      }

      const token = await currentUser.getIdToken();

      const response = await fetch(
        `${API_BASE_URL}/technician/assigned`,
        {
          method: 'GET',
          headers: {
            Authorization: `Bearer ${token}`,
          },
        }
      );

      const result = await response.json();

      if (!response.ok || !result.success) {
        throw new Error(
          result.message || 'Unable to retrieve assigned complaints.'
        );
      }

      // Retrieve images for every assigned complaint.
      const complaintsWithImages = await Promise.all(
        (result.complaints ?? []).map(async (complaint: Complaint) => {
          try {
            const imageResponse = await fetch(
              `${API_BASE_URL}/complaints/${complaint.complaintId}/images`,
              {
                method: 'GET',
                headers: {
                  Authorization: `Bearer ${token}`,
                },
              }
            );

            if (!imageResponse.ok) {
              console.error(
                `Image loading failed for ${complaint.complaintId}`,
                await imageResponse.text()
              );

              return { ...complaint, images: [] };
            }

            const imageResult = await imageResponse.json();

            return {
              ...complaint,
              images: imageResult.success
                ? imageResult.images ?? []
                : [],
            };
          } catch (imageError) {
            console.error('Image loading failed:', imageError);
            return { ...complaint, images: [] };
          }
        })
      );

      setComplaints(complaintsWithImages);
    } catch (err) {
      console.error('Technician complaints loading failed:', err);

      setError(
        err instanceof Error
          ? err.message
          : 'Unable to load your assigned complaints.'
      );
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, []);

  useEffect(() => {
    void loadComplaints();
  }, [loadComplaints]);

  const updateWorkStatus = async (
    complaintId: string,
    status: 'in_progress' | 'resolved'
  ) => {
    const notes = resolutionNotes[complaintId] ?? '';

    if (status === 'resolved' && !notes.trim()) {
      setActionMessage(
        'Please enter resolution notes before completing this work.'
      );
      return;
    }

    setSavingComplaint(complaintId);
    setActionMessage('');

    try {
      const currentUser = auth.currentUser;

      if (!currentUser) {
        throw new Error('Your session has expired. Please log in again.');
      }

      const token = await currentUser.getIdToken();

      const response = await fetch(
        `${API_BASE_URL}/technician/${complaintId}/status`,
        {
          method: 'PUT',
          headers: {
            'Content-Type': 'application/json',
            Authorization: `Bearer ${token}`,
          },
          body: JSON.stringify({
            status,
            resolutionNotes: notes,
          }),
        }
      );

      const result = await response.json();

      if (!response.ok || !result.success) {
        throw new Error(
          result.message || 'Unable to update work status.'
        );
      }

      setActionMessage(
        status === 'in_progress'
          ? 'Work started successfully.'
          : 'Work completed successfully.'
      );

      await loadComplaints(true);
    } catch (err) {
      console.error('Technician work update failed:', err);

      setActionMessage(
        err instanceof Error
          ? err.message
          : 'Unable to update work status.'
      );
    } finally {
      setSavingComplaint(null);
    }
  };

  const totalCount = complaints.length;

  const pendingCount = complaints.filter(
    (item) => item.status === 'pending'
  ).length;

  const inProgressCount = complaints.filter(
    (item) => item.status === 'in_progress'
  ).length;

  const resolvedCount = complaints.filter(
    (item) => item.status === 'resolved'
  ).length;

  const stats = [
    {
      title: 'Assigned Work',
      value: totalCount,
      description: 'Total complaints assigned to you',
      icon: ClipboardList,
      color: '#2563eb',
      background: '#eff6ff',
    },
    {
      title: 'Pending',
      value: pendingCount,
      description: 'Work waiting to be started',
      icon: Clock,
      color: '#d97706',
      background: '#fffbeb',
    },
    {
      title: 'In Progress',
      value: inProgressCount,
      description: 'Work currently being handled',
      icon: Activity,
      color: '#7c3aed',
      background: '#f5f3ff',
    },
    {
      title: 'Completed',
      value: resolvedCount,
      description: 'Successfully resolved complaints',
      icon: CheckCircle2,
      color: '#059669',
      background: '#ecfdf5',
    },
  ];

  const departmentName = profile.department
    ? profile.department
        .replace(/_/g, ' ')
        .replace(/\b\w/g, (char) => char.toUpperCase())
    : 'Not Assigned';

  return (
    <div style={styles.page}>
      <header style={styles.header}>
        <div>
          <p style={styles.eyebrow}>SMART CAMPUS MANAGEMENT</p>
          <h1 style={styles.heading}>Technician Dashboard</h1>
          <p style={styles.subtitle}>
            View your assignments and manage maintenance work.
          </p>
        </div>

        <div style={styles.headerActions}>
          <div style={styles.account}>
            <UserCircle size={22} />
            <div>
              <strong>{profile.name}</strong>
              <span>Technician</span>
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

      <section style={styles.welcome}>
        <div>
          <p style={styles.welcomeLabel}>TECHNICIAN WORKSPACE</p>
          <h2 style={styles.welcomeTitle}>
            Welcome, {profile.name}!
          </h2>
          <p style={styles.welcomeText}>
            Here you can view complaints assigned to you, start
            maintenance work and update completed tasks.
          </p>
        </div>

        <div style={styles.welcomeIcon}>
          <Wrench size={55} />
        </div>
      </section>

      <section style={styles.departmentCard}>
        <div style={styles.departmentIcon}>
          <Wrench size={24} />
        </div>

        <div>
          <p style={styles.departmentLabel}>YOUR DEPARTMENT</p>
          <h2 style={styles.departmentName}>{departmentName}</h2>
          <p style={styles.departmentDescription}>
            Technician: {profile.name}
          </p>
        </div>
      </section>

      <section style={styles.section}>
        <div style={styles.sectionHeader}>
          <div>
            <h2 style={styles.sectionTitle}>Work Overview</h2>
            <p style={styles.sectionDescription}>
              Summary of your assigned complaints
            </p>
          </div>

          <button
            type="button"
            style={styles.refreshButton}
            onClick={() => void loadComplaints(true)}
            disabled={refreshing}
          >
            <RefreshCw size={15} />
            {refreshing ? 'Refreshing...' : 'Refresh'}
          </button>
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

                <h3 style={styles.statValue}>
                  {loading ? '—' : stat.value}
                </h3>

                <p style={styles.statDescription}>
                  {stat.description}
                </p>
              </article>
            );
          })}
        </div>
      </section>

      <section style={styles.section}>
        <div style={styles.sectionHeader}>
          <div>
            <h2 style={styles.sectionTitle}>My Assigned Complaints</h2>
            <p style={styles.sectionDescription}>
              Complaints assigned to your technician account
            </p>
          </div>

          <span style={styles.countLabel}>
            {complaints.length} Assignments
          </span>
        </div>

        {error && (
          <div style={styles.errorMessage}>
            <AlertCircle size={18} />
            <span>{error}</span>
          </div>
        )}

        {actionMessage && (
          <div style={styles.actionMessage}>
            <AlertCircle size={18} />
            <span>{actionMessage}</span>
            <button
              type="button"
              style={styles.dismissButton}
              onClick={() => setActionMessage('')}
            >
              ×
            </button>
          </div>
        )}

        {loading ? (
          <div style={styles.emptyState}>
            <RefreshCw size={28} />
            <h3>Loading your assignments...</h3>
            <p>Please wait while we retrieve your work.</p>
          </div>
        ) : complaints.length === 0 ? (
          <div style={styles.emptyState}>
            <div style={styles.emptyIcon}>
              <ClipboardList size={32} />
            </div>
            <h3 style={styles.emptyTitle}>No assigned complaints</h3>
            <p style={styles.emptyText}>
              When your Department Coordinator assigns work to you,
              it will appear here.
            </p>
          </div>
        ) : (
          <div style={styles.complaintList}>
            {complaints.map((complaint) => {
              const isResolved = complaint.status === 'resolved';
              const isInProgress = complaint.status === 'in_progress';
              const isPending = complaint.status === 'pending';

              return (
                <article
                  key={complaint.complaintId}
                  style={styles.complaintCard}
                >
                  <div style={styles.complaintTop}>
                    <div>
                      <h3 style={styles.complaintTitle}>
                        {complaint.title}
                      </h3>
                      <span style={styles.complaintId}>
                        ID: {complaint.complaintId}
                      </span>
                    </div>

                    <span
                      style={{
                        ...styles.statusBadge,
                        ...getStatusStyle(complaint.status),
                      }}
                    >
                      {displayStatus(complaint.status)}
                    </span>
                  </div>

                  <p style={styles.complaintDescription}>
                    {complaint.description}
                  </p>

                  {/* Attached complaint images */}
                  {complaint.images && complaint.images.length > 0 && (
                    <div style={{ margin: '15px 0' }}>
                      <strong style={{ fontSize: '13px' }}>
                        Attached Images
                      </strong>

                      <div
                        style={{
                          display: 'flex',
                          flexWrap: 'wrap',
                          gap: '12px',
                          marginTop: '10px',
                        }}
                      >
                        {complaint.images.map((image, index) => (
                          <a
                            key={image.path || index}
                            href={image.signedUrl}
                            target="_blank"
                            rel="noopener noreferrer"
                          >
                            <img
                              src={image.signedUrl}
                              alt={`Complaint attachment ${index + 1}`}
                              style={{
                                width: '160px',
                                height: '120px',
                                objectFit: 'cover',
                                borderRadius: '10px',
                                border: '1px solid #e2e8f0',
                                cursor: 'pointer',
                              }}
                            />
                          </a>
                        ))}
                      </div>
                    </div>
                  )}

                  <div style={styles.complaintDetails}>
                    <span>
                      <FileText size={14} />
                      {complaint.category.replace(/_/g, ' ')}
                    </span>

                    <span>
                      <MapPin size={14} />
                      {complaint.location}
                    </span>

                    <span>
                      <Clock size={14} />
                      {formatDate(complaint.createdAt)}
                    </span>
                  </div>

                  <div style={styles.applicantPanel}>
                    <strong>Reported by</strong>
                    <p>{complaint.submittedByName || 'Unknown applicant'}</p>
                    {complaint.submittedByEmail && (
                      <p>{complaint.submittedByEmail}</p>
                    )}
                  </div>

                  {isPending && (
                    <div style={styles.actionPanel}>
                      <p style={styles.actionDescription}>
                        This complaint is assigned to you and is waiting
                        for you to start work.
                      </p>

                      <button
                        type="button"
                        style={styles.startButton}
                        disabled={savingComplaint === complaint.complaintId}
                        onClick={() =>
                          void updateWorkStatus(
                            complaint.complaintId,
                            'in_progress'
                          )
                        }
                      >
                        <PlayCircle size={17} />
                        {savingComplaint === complaint.complaintId
                          ? 'Starting...'
                          : 'Start Work'}
                      </button>
                    </div>
                  )}

                  {isInProgress && (
                    <div style={styles.actionPanel}>
                      <h4 style={styles.actionHeading}>
                        <Activity size={17} />
                        Work in Progress
                      </h4>

                      <label style={styles.notesLabel}>
                        Work Completion Notes
                      </label>

                      <textarea
                        style={styles.textarea}
                        rows={4}
                        placeholder="Describe the work completed, repairs made and current condition..."
                        value={
                          resolutionNotes[complaint.complaintId] ?? ''
                        }
                        onChange={(event) =>
                          setResolutionNotes((previous) => ({
                            ...previous,
                            [complaint.complaintId]: event.target.value,
                          }))
                        }
                      />

                      <button
                        type="button"
                        style={styles.completeButton}
                        disabled={
                          savingComplaint === complaint.complaintId ||
                          !(resolutionNotes[complaint.complaintId] ?? '').trim()
                        }
                        onClick={() =>
                          void updateWorkStatus(
                            complaint.complaintId,
                            'resolved'
                          )
                        }
                      >
                        <CheckCheck size={17} />
                        {savingComplaint === complaint.complaintId
                          ? 'Completing...'
                          : 'Mark as Completed'}
                      </button>
                    </div>
                  )}

                  {isResolved && (
                    <div style={styles.resolvedPanel}>
                      <CheckCircle2 size={19} />
                      <div>
                        <strong>Work Completed</strong>
                        <p>
                          {complaint.resolutionNotes ||
                            'No resolution notes available.'}
                        </p>
                      </div>
                    </div>
                  )}
                </article>
              );
            })}
          </div>
        )}
      </section>

      <section style={styles.accountDetails}>
        <h3>Technician Information</h3>
        <p><strong>Name:</strong> {profile.name}</p>
        <p><strong>Email:</strong> {profile.email}</p>
        <p><strong>Role:</strong> Technician</p>
        <p><strong>Department:</strong> {departmentName}</p>
      </section>

      <footer style={styles.footer}>
        <span>Smart Campus · Technician Portal</span>
        <span>Logged in as {profile.email}</span>
      </footer>
    </div>
  );
}

const styles: Record<string, React.CSSProperties> = {
  page: {
    minHeight: '100vh',
    padding: '32px',
    maxWidth: '1450px',
    margin: '0 auto',
    color: '#172b4d',
    background: '#f5f7fb',
    boxSizing: 'border-box',
  },

  header: {
    display: 'flex',
    justifyContent: 'space-between',
    alignItems: 'center',
    flexWrap: 'wrap',
    gap: '20px',
    marginBottom: '28px',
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
    marginBottom: '25px',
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
    maxWidth: '620px',
    lineHeight: 1.7,
  },

  welcomeIcon: {
    opacity: 0.8,
    padding: '22px',
    background: '#ffffff18',
    borderRadius: '18px',
  },

  departmentCard: {
    display: 'flex',
    alignItems: 'center',
    gap: '18px',
    padding: '22px',
    background: '#fff',
    border: '1px solid #e8edf4',
    borderRadius: '14px',
    marginBottom: '34px',
  },

  departmentIcon: {
    width: '52px',
    height: '52px',
    display: 'grid',
    placeItems: 'center',
    borderRadius: '12px',
    background: '#eff6ff',
    color: '#2563eb',
  },

  departmentLabel: {
    fontSize: '10px',
    fontWeight: 700,
    letterSpacing: '1px',
    color: '#64748b',
    margin: '0 0 5px',
  },

  departmentName: {
    fontSize: '20px',
    margin: 0,
  },

  departmentDescription: {
    fontSize: '12px',
    color: '#64748b',
    margin: '5px 0 0',
  },

  section: {
    marginBottom: '34px',
  },

  sectionHeader: {
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'space-between',
    flexWrap: 'wrap',
    gap: '12px',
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

  refreshButton: {
    display: 'flex',
    alignItems: 'center',
    gap: '8px',
    padding: '10px 14px',
    border: '1px solid #e2e8f0',
    borderRadius: '9px',
    background: '#fff',
    color: '#334155',
    cursor: 'pointer',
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

  countLabel: {
    padding: '7px 11px',
    background: '#eff6ff',
    color: '#2563eb',
    borderRadius: '20px',
    fontSize: '11px',
    fontWeight: 700,
  },

  complaintList: {
    display: 'grid',
    gap: '15px',
  },

  complaintCard: {
    background: '#fff',
    border: '1px solid #e8edf4',
    borderRadius: '14px',
    padding: '22px',
  },

  complaintTop: {
    display: 'flex',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
    gap: '12px',
    flexWrap: 'wrap',
  },

  complaintTitle: {
    fontSize: '16px',
    margin: '0 0 7px',
  },

  complaintId: {
    fontSize: '11px',
    color: '#94a3b8',
  },

  statusBadge: {
    padding: '6px 11px',
    borderRadius: '20px',
    fontSize: '11px',
    fontWeight: 700,
  },

  complaintDescription: {
    fontSize: '13px',
    color: '#475569',
    lineHeight: 1.7,
    margin: '15px 0',
  },

  complaintDetails: {
    display: 'flex',
    flexWrap: 'wrap',
    gap: '12px 20px',
    fontSize: '12px',
    color: '#64748b',
  },

  applicantPanel: {
    marginTop: '16px',
    padding: '14px',
    background: '#f8fafc',
    borderRadius: '9px',
    fontSize: '12px',
    color: '#475569',
  },

  actionPanel: {
    marginTop: '18px',
    padding: '18px',
    background: '#f8fafc',
    border: '1px solid #e2e8f0',
    borderRadius: '11px',
  },

  actionDescription: {
    fontSize: '13px',
    color: '#64748b',
    margin: '0 0 13px',
  },

  actionHeading: {
    display: 'flex',
    alignItems: 'center',
    gap: '8px',
    fontSize: '14px',
    color: '#6d28d9',
    margin: '0 0 15px',
  },

  notesLabel: {
    display: 'block',
    fontSize: '12px',
    fontWeight: 600,
    color: '#334155',
    marginBottom: '8px',
  },

  textarea: {
    width: '100%',
    boxSizing: 'border-box',
    padding: '12px',
    border: '1px solid #cbd5e1',
    borderRadius: '8px',
    fontFamily: 'inherit',
    fontSize: '13px',
    resize: 'vertical',
    marginBottom: '13px',
  },

  startButton: {
    display: 'inline-flex',
    alignItems: 'center',
    justifyContent: 'center',
    gap: '8px',
    padding: '11px 16px',
    border: 'none',
    borderRadius: '8px',
    background: '#2563eb',
    color: '#fff',
    fontSize: '13px',
    fontWeight: 600,
    cursor: 'pointer',
  },

  completeButton: {
    display: 'inline-flex',
    alignItems: 'center',
    justifyContent: 'center',
    gap: '8px',
    padding: '11px 16px',
    border: 'none',
    borderRadius: '8px',
    background: '#047857',
    color: '#fff',
    fontSize: '13px',
    fontWeight: 600,
    cursor: 'pointer',
  },

  resolvedPanel: {
    display: 'flex',
    alignItems: 'flex-start',
    gap: '12px',
    marginTop: '18px',
    padding: '16px',
    background: '#ecfdf5',
    color: '#047857',
    borderRadius: '10px',
    fontSize: '13px',
  },

  errorMessage: {
    display: 'flex',
    alignItems: 'center',
    gap: '10px',
    padding: '14px',
    background: '#fee2e2',
    color: '#b91c1c',
    borderRadius: '10px',
    marginBottom: '15px',
    fontSize: '13px',
  },

  actionMessage: {
    display: 'flex',
    alignItems: 'center',
    gap: '10px',
    padding: '13px',
    background: '#eff6ff',
    color: '#1d4ed8',
    borderRadius: '10px',
    marginBottom: '15px',
    fontSize: '13px',
  },

  dismissButton: {
    marginLeft: 'auto',
    border: 'none',
    background: 'transparent',
    color: 'inherit',
    fontSize: '20px',
    cursor: 'pointer',
  },

  emptyState: {
    textAlign: 'center',
    background: '#fff',
    border: '1px solid #e8edf4',
    borderRadius: '14px',
    padding: '40px 20px',
    color: '#64748b',
  },

  emptyIcon: {
    color: '#94a3b8',
    marginBottom: '12px',
  },

  emptyTitle: {
    fontSize: '16px',
    margin: '8px 0',
    color: '#172b4d',
  },

  emptyText: {
    color: '#64748b',
    fontSize: '13px',
    lineHeight: 1.6,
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
