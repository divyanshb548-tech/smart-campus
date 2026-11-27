
import { useCallback, useEffect, useState } from 'react';

import {
  ClipboardList,
  Clock,
  CheckCircle2,
  Building2,
  Activity,
  Bell,
  LogOut,
  UserCircle,
  AlertTriangle,
  FileText,
  LayoutDashboard,
  RefreshCw,
  MapPin,
  User,
  AlertCircle,
  UserCheck,
  Wrench,
  Save,
} from 'lucide-react';

import { auth } from '../lib/firebase';

const API_BASE_URL = import.meta.env.VITE_API_BASE_URL;

interface CoordinatorDashboardProps {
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
  assignedTechnicianUid?: string | null;
  assignedTechnicianName?: string | null;
  resolutionNotes?: string;
  images?: {
    path: string;
    signedUrl: string;
    contentType?: string;
    uploadedAt?: string;
  }[];
}

interface Technician {
  uid: string;
  name: string;
  email: string;
  departmentId: string;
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

  if (Number.isNaN(date.getTime())) {
    return 'Date unavailable';
  }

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

function getStatusStyle(status: string) {
  switch (status.toLowerCase()) {
    case 'resolved':
      return {
        color: '#047857',
        background: '#d1fae5',
      };

    case 'in_progress':
      return {
        color: '#6d28d9',
        background: '#ede9fe',
      };

    case 'pending':
      return {
        color: '#b45309',
        background: '#fef3c7',
      };

    case 'needs_review':
      return {
        color: '#b91c1c',
        background: '#fee2e2',
      };

    default:
      return {
        color: '#475569',
        background: '#e2e8f0',
      };
  }
}

export default function CoordinatorDashboard({
  profile,
  onLogout,
}: CoordinatorDashboardProps) {
  const departmentName = profile.department
    ? profile.department
        .replace(/_/g, ' ')
        .replace(/\b\w/g, (char) => char.toUpperCase())
    : 'Not Assigned';

  const [complaints, setComplaints] = useState<Complaint[]>([]);
  const [technicians, setTechnicians] = useState<Technician[]>([]);

  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [loadingTechnicians, setLoadingTechnicians] = useState(true);

  const [error, setError] = useState('');
  const [technicianError, setTechnicianError] = useState('');
  const [actionMessage, setActionMessage] = useState('');

  const [selectedTechnicians, setSelectedTechnicians] =
    useState<Record<string, string>>({});

  const [resolutionNotes, setResolutionNotes] =
    useState<Record<string, string>>({});

  const [savingAssignment, setSavingAssignment] =
    useState<string | null>(null);

  const [savingStatus, setSavingStatus] =
    useState<string | null>(null);

  const [selectedStatuses, setSelectedStatuses] =
    useState<Record<string, string>>({});

  const getToken = async () => {
    const currentUser = auth.currentUser;

    if (!currentUser) {
      throw new Error('Your session has expired. Please log in again.');
    }

    return currentUser.getIdToken();
  };

  // Load department complaints and their attached images.
  const loadComplaints = useCallback(async (isRefresh = false) => {
    if (isRefresh) {
      setRefreshing(true);
    } else {
      setLoading(true);
    }

    setError('');

    try {
      const token = await getToken();

      const response = await fetch(
        `${API_BASE_URL}/complaints/department`,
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
          result.message || 'Unable to retrieve department complaints.'
        );
      }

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
      console.error('Department complaints loading failed:', err);

      setError(
        err instanceof Error
          ? err.message
          : 'Unable to load department complaints.'
      );
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, []);

  // Load active technicians belonging to this department.
  const loadTechnicians = useCallback(async () => {
    setLoadingTechnicians(true);
    setTechnicianError('');

    try {
      const token = await getToken();

      const response = await fetch(
        `${API_BASE_URL}/complaints/department/technicians`,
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
          result.message || 'Unable to retrieve department technicians.'
        );
      }

      setTechnicians(result.technicians ?? []);
    } catch (err) {
      console.error('Technician loading failed:', err);

      setTechnicianError(
        err instanceof Error
          ? err.message
          : 'Unable to load technicians.'
      );
    } finally {
      setLoadingTechnicians(false);
    }
  }, []);

  useEffect(() => {
    void loadComplaints();
    void loadTechnicians();
  }, [loadComplaints, loadTechnicians]);

  // Assign a complaint to a technician.
  const handleAssignTechnician = async (complaintId: string) => {
    const technicianUid = selectedTechnicians[complaintId];

    if (!technicianUid) {
      setActionMessage('Please select a technician first.');
      return;
    }

    setSavingAssignment(complaintId);
    setActionMessage('');

    try {
      const token = await getToken();

      const response = await fetch(
        `${API_BASE_URL}/complaints/${complaintId}/assign`,
        {
          method: 'PUT',
          headers: {
            'Content-Type': 'application/json',
            Authorization: `Bearer ${token}`,
          },
          body: JSON.stringify({ technicianUid }),
        }
      );

      const result = await response.json();

      if (!response.ok || !result.success) {
        throw new Error(result.message || 'Unable to assign technician.');
      }

      setActionMessage('Technician assigned successfully.');

      await loadComplaints(true);
    } catch (err) {
      console.error('Technician assignment failed:', err);

      setActionMessage(
        err instanceof Error ? err.message : 'Unable to assign technician.'
      );
    } finally {
      setSavingAssignment(null);
    }
  };

  // Update complaint status.
  const handleUpdateStatus = async (complaintId: string) => {
    const status = selectedStatuses[complaintId];

    if (!status) {
      setActionMessage('Please select a complaint status.');
      return;
    }

    const notes = resolutionNotes[complaintId] ?? '';

    if (status === 'resolved' && !notes.trim()) {
      setActionMessage(
        'Please enter resolution notes before marking the complaint as resolved.'
      );
      return;
    }

    setSavingStatus(complaintId);
    setActionMessage('');

    try {
      const token = await getToken();

      const response = await fetch(
        `${API_BASE_URL}/complaints/${complaintId}/status`,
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
        throw new Error(result.message || 'Unable to update complaint status.');
      }

      setActionMessage('Complaint status updated successfully.');

      await loadComplaints(true);
    } catch (err) {
      console.error('Complaint status update failed:', err);

      setActionMessage(
        err instanceof Error
          ? err.message
          : 'Unable to update complaint status.'
      );
    } finally {
      setSavingStatus(null);
    }
  };

  const totalComplaints = complaints.length;

  const pendingCount = complaints.filter(
    (item) =>
      item.status === 'pending' ||
      item.status === 'needs_review'
  ).length;

  const inProgressCount = complaints.filter(
    (item) => item.status === 'in_progress'
  ).length;

  const resolvedCount = complaints.filter(
    (item) => item.status === 'resolved'
  ).length;

  const stats = [
    {
      title: 'Total Complaints',
      value: totalComplaints,
      description: 'Complaints received by department',
      icon: ClipboardList,
      color: '#2563eb',
      background: '#eff6ff',
    },
    {
      title: 'Pending Complaints',
      value: pendingCount,
      description: 'Awaiting action',
      icon: Clock,
      color: '#d97706',
      background: '#fffbeb',
    },
    {
      title: 'In Progress',
      value: inProgressCount,
      description: 'Currently being handled',
      icon: Activity,
      color: '#7c3aed',
      background: '#f5f3ff',
    },
    {
      title: 'Resolved',
      value: resolvedCount,
      description: 'Successfully completed',
      icon: CheckCircle2,
      color: '#059669',
      background: '#ecfdf5',
    },
  ];

  return (
    <div style={styles.page}>
      {/* Header */}
      <header style={styles.header}>
        <div>
          <p style={styles.eyebrow}>
            SMART CAMPUS MANAGEMENT
          </p>

          <h1 style={styles.heading}>
            Coordinator Dashboard
          </h1>

          <p style={styles.subtitle}>
            Manage department complaints and maintenance activities.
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
            <UserCircle size={22} />

            <div>
              <strong>{profile.name}</strong>
              <span>Department Coordinator</span>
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

      {/* Department Banner */}
      <section style={styles.welcome}>
        <div>
          <p style={styles.welcomeLabel}>
            DEPARTMENT WORKSPACE
          </p>

          <h2 style={styles.welcomeTitle}>
            Welcome, {profile.name}!
          </h2>

          <p style={styles.welcomeText}>
            You are managing the {departmentName} Department.
            Monitor complaints, coordinate technicians and
            oversee maintenance operations.
          </p>
        </div>

        <div style={styles.welcomeIcon}>
          <Building2 size={58} />
        </div>
      </section>

      {/* Department Information */}
      <section style={styles.departmentCard}>
        <div style={styles.departmentIcon}>
          <LayoutDashboard size={25} />
        </div>

        <div>
          <p style={styles.departmentLabel}>
            YOUR ASSIGNED DEPARTMENT
          </p>

          <h2 style={styles.departmentName}>
            {departmentName}
          </h2>

          <p style={styles.departmentDescription}>
            Coordinator: {profile.name}
          </p>
        </div>
      </section>

      {/* Statistics */}
      <section style={styles.section}>
        <div style={styles.sectionHeader}>
          <div>
            <h2 style={styles.sectionTitle}>
              Department Overview
            </h2>

            <p style={styles.sectionDescription}>
              Live complaint management statistics
            </p>
          </div>

          <button
            type="button"
            style={styles.refreshButton}
            onClick={() => {
              void loadComplaints(true);
              void loadTechnicians();
            }}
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
              <article
                key={stat.title}
                style={styles.statCard}
              >
                <div
                  style={{
                    ...styles.statIcon,
                    background: stat.background,
                    color: stat.color,
                  }}
                >
                  <Icon size={22} />
                </div>

                <p style={styles.statTitle}>
                  {stat.title}
                </p>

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

      {/* Department Operations */}
      <section style={styles.section}>
        <div style={styles.sectionHeader}>
          <div>
            <h2 style={styles.sectionTitle}>
              Department Operations
            </h2>

            <p style={styles.sectionDescription}>
              Overview of your department's activities
            </p>
          </div>
        </div>

        <div style={styles.operationsGrid}>
          <article style={styles.operationCard}>
            <div style={styles.operationIcon}>
              <ClipboardList size={23} />
            </div>

            <h3 style={styles.operationTitle}>
              Complaint Management
            </h3>

            <p style={styles.operationText}>
              Review and manage complaints assigned to your department.
            </p>
          </article>

          <article style={styles.operationCard}>
            <div style={styles.operationIcon}>
              <User size={23} />
            </div>

            <h3 style={styles.operationTitle}>
              Technician Management
            </h3>

            <p style={styles.operationText}>
              {technicians.length} active technician(s) available in your department.
            </p>
          </article>

          <article style={styles.operationCard}>
            <div style={styles.operationIcon}>
              <Activity size={23} />
            </div>

            <h3 style={styles.operationTitle}>
              Work Orders
            </h3>

            <p style={styles.operationText}>
              Assign maintenance work and monitor its progress.
            </p>
          </article>

          <article style={styles.operationCard}>
            <div style={styles.operationIcon}>
              <FileText size={23} />
            </div>

            <h3 style={styles.operationTitle}>
              Department Reports
            </h3>

            <p style={styles.operationText}>
              Review complaint resolution and maintenance performance.
            </p>
          </article>
        </div>
      </section>

      {/* Technician Overview */}
      <section style={styles.section}>
        <div style={styles.sectionHeader}>
          <div>
            <h2 style={styles.sectionTitle}>
              Department Technicians
            </h2>

            <p style={styles.sectionDescription}>
              Active technicians available for complaint assignments
            </p>
          </div>

          <span style={styles.countLabel}>
            {technicians.length} Technicians
          </span>
        </div>

        {technicianError && (
          <div style={styles.errorMessage}>
            <AlertCircle size={19} />
            <span>{technicianError}</span>
          </div>
        )}

        {loadingTechnicians ? (
          <div style={styles.emptyState}>
            <RefreshCw size={26} />
            <h3>Loading technicians...</h3>
          </div>
        ) : technicians.length === 0 ? (
          <div style={styles.emptyState}>
            <UserCheck size={30} />
            <h3 style={styles.emptyTitle}>
              No active technicians found
            </h3>
            <p style={styles.emptyText}>
              Ask the administrator to create active technician accounts
              and assign them to your department.
            </p>
          </div>
        ) : (
          <div style={styles.technicianGrid}>
            {technicians.map((technician) => (
              <article
                key={technician.uid}
                style={styles.technicianCard}
              >
                <div style={styles.technicianIcon}>
                  <Wrench size={21} />
                </div>

                <div>
                  <h3 style={styles.technicianName}>
                    {technician.name}
                  </h3>

                  <p style={styles.technicianEmail}>
                    {technician.email}
                  </p>

                  <span style={styles.activeLabel}>
                    Active
                  </span>
                </div>
              </article>
            ))}
          </div>
        )}
      </section>

      {/* Department Complaints */}
      <section style={styles.section}>
        <div style={styles.sectionHeader}>
          <div>
            <h2 style={styles.sectionTitle}>
              Department Complaints
            </h2>

            <p style={styles.sectionDescription}>
              Assign technicians and manage complaint progress
            </p>
          </div>

          <span style={styles.countLabel}>
            {complaints.length} Complaints
          </span>
        </div>

        {error && (
          <div style={styles.errorMessage}>
            <AlertCircle size={19} />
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
            <h3>Loading complaints...</h3>
            <p>Please wait while we retrieve department complaints.</p>
          </div>
        ) : complaints.length === 0 ? (
          <div style={styles.emptyState}>
            <div style={styles.emptyIcon}>
              <AlertTriangle size={30} />
            </div>

            <h3 style={styles.emptyTitle}>
              No complaints available
            </h3>

            <p style={styles.emptyText}>
              New complaints routed to your department will appear here.
            </p>
          </div>
        ) : (
          <div style={styles.complaintList}>
            {complaints.map((complaint) => {
              const isResolved = complaint.status === 'resolved';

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

                  {/* Complaint Images */}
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
                      <User size={14} />
                      {complaint.submittedByName || 'Unknown applicant'}
                    </span>

                    <span>
                      <Clock size={14} />
                      {formatDate(complaint.createdAt)}
                    </span>
                  </div>

                  {complaint.submittedByEmail && (
                    <p style={styles.applicantEmail}>
                      Applicant email: {complaint.submittedByEmail}
                    </p>
                  )}

                  <div style={styles.managementPanel}>
                    <h4 style={styles.managementHeading}>
                      <UserCheck size={17} />
                      Technician Assignment
                    </h4>

                    {complaint.assignedTechnicianName ? (
                      <p style={styles.assignmentInfo}>
                        Currently assigned to: {complaint.assignedTechnicianName}
                      </p>
                    ) : (
                      <p style={styles.unassignedInfo}>
                        No technician assigned yet.
                      </p>
                    )}

                    <div style={styles.controlRow}>
                      <select
                        style={styles.select}
                        value={
                          selectedTechnicians[complaint.complaintId] ??
                          complaint.assignedTechnicianUid ??
                          ''
                        }
                        onChange={(event) =>
                          setSelectedTechnicians((previous) => ({
                            ...previous,
                            [complaint.complaintId]: event.target.value,
                          }))
                        }
                        disabled={
                          isResolved ||
                          technicians.length === 0 ||
                          loadingTechnicians
                        }
                      >
                        <option value="">
                          Select a technician
                        </option>

                        {technicians.map((technician) => (
                          <option
                            key={technician.uid}
                            value={technician.uid}
                          >
                            {technician.name} ({technician.email})
                          </option>
                        ))}
                      </select>

                      <button
                        type="button"
                        style={{
                          ...styles.primaryButton,
                          opacity:
                            isResolved ||
                            !selectedTechnicians[complaint.complaintId] ||
                            savingAssignment === complaint.complaintId
                              ? 0.55
                              : 1,
                        }}
                        onClick={() =>
                          void handleAssignTechnician(complaint.complaintId)
                        }
                        disabled={
                          isResolved ||
                          !selectedTechnicians[complaint.complaintId] ||
                          savingAssignment === complaint.complaintId
                        }
                      >
                        <UserCheck size={16} />
                        {savingAssignment === complaint.complaintId
                          ? 'Assigning...'
                          : 'Assign Technician'}
                      </button>
                    </div>

                    {isResolved && (
                      <p style={styles.resolvedNotice}>
                        This complaint has been resolved. Reassignment is disabled.
                      </p>
                    )}
                  </div>

                  <div style={styles.managementPanel}>
                    <h4 style={styles.managementHeading}>
                      <Activity size={17} />
                      Complaint Status
                    </h4>

                    <div style={styles.controlRow}>
                      <select
                        style={styles.select}
                        value={
                          selectedStatuses[complaint.complaintId] ??
                          complaint.status
                        }
                        onChange={(event) =>
                          setSelectedStatuses((previous) => ({
                            ...previous,
                            [complaint.complaintId]: event.target.value,
                          }))
                        }
                        disabled={isResolved}
                      >
                        <option value="pending">Pending</option>
                        <option value="in_progress">In Progress</option>
                        <option value="resolved">Resolved</option>
                      </select>

                      <button
                        type="button"
                        style={{
                          ...styles.primaryButton,
                          background: '#047857',
                          opacity:
                            isResolved ||
                            !selectedStatuses[complaint.complaintId] ||
                            selectedStatuses[complaint.complaintId] === complaint.status ||
                            savingStatus === complaint.complaintId
                              ? 0.55
                              : 1,
                        }}
                        onClick={() =>
                          void handleUpdateStatus(complaint.complaintId)
                        }
                        disabled={
                          isResolved ||
                          !selectedStatuses[complaint.complaintId] ||
                          selectedStatuses[complaint.complaintId] === complaint.status ||
                          savingStatus === complaint.complaintId
                        }
                      >
                        <Save size={16} />
                        {savingStatus === complaint.complaintId
                          ? 'Updating...'
                          : 'Update Status'}
                      </button>
                    </div>

                    {selectedStatuses[complaint.complaintId] === 'resolved' &&
                      !isResolved && (
                        <div style={styles.notesContainer}>
                          <label style={styles.notesLabel}>
                            Resolution Notes (Required)
                          </label>

                          <textarea
                            style={styles.textarea}
                            placeholder="Describe the work completed and how the issue was resolved..."
                            value={
                              resolutionNotes[complaint.complaintId] ?? ''
                            }
                            onChange={(event) =>
                              setResolutionNotes((previous) => ({
                                ...previous,
                                [complaint.complaintId]: event.target.value,
                              }))
                            }
                            rows={3}
                          />
                        </div>
                      )}

                    {complaint.resolutionNotes && (
                      <p style={styles.resolutionInfo}>
                        Resolution notes: {complaint.resolutionNotes}
                      </p>
                    )}

                    {isResolved && (
                      <p style={styles.resolvedNotice}>
                        This complaint has been marked as resolved.
                      </p>
                    )}
                  </div>
                </article>
              );
            })}
          </div>
        )}
      </section>

      {/* Account Information */}
      <section style={styles.accountDetails}>
        <h3>Coordinator Information</h3>

        <p>
          <strong>Name:</strong> {profile.name}
        </p>

        <p>
          <strong>Email:</strong> {profile.email}
        </p>

        <p>
          <strong>Role:</strong> Department Coordinator
        </p>

        <p>
          <strong>Department:</strong> {departmentName}
        </p>
      </section>

      {/* Footer */}
      <footer style={styles.footer}>
        <span>
          Smart Campus · Department Portal
        </span>

        <span>
          Logged in as {profile.email}
        </span>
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

  notification: {
    width: '44px',
    height: '44px',
    background: '#fff',
    border: '1px solid #e2e8f0',
    borderRadius: '12px',
    color: '#334155',
    cursor: 'pointer',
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

  operationsGrid: {
    display: 'grid',
    gridTemplateColumns: 'repeat(auto-fit, minmax(230px, 1fr))',
    gap: '16px',
  },

  operationCard: {
    background: '#fff',
    border: '1px solid #e8edf4',
    borderRadius: '14px',
    padding: '22px',
  },

  operationIcon: {
    width: '44px',
    height: '44px',
    display: 'grid',
    placeItems: 'center',
    borderRadius: '11px',
    background: '#eff6ff',
    color: '#2563eb',
    marginBottom: '15px',
  },

  operationTitle: {
    fontSize: '15px',
    margin: '0 0 8px',
  },

  operationText: {
    fontSize: '12px',
    lineHeight: 1.6,
    color: '#64748b',
    margin: 0,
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

  applicantEmail: {
    marginTop: '12px',
    fontSize: '12px',
    color: '#64748b',
  },

  managementPanel: {
    marginTop: '20px',
    padding: '18px',
    background: '#f8fafc',
    border: '1px solid #e2e8f0',
    borderRadius: '12px',
  },

  managementHeading: {
    display: 'flex',
    alignItems: 'center',
    gap: '8px',
    fontSize: '14px',
    margin: '0 0 13px',
    color: '#1e3a5f',
  },

  assignmentInfo: {
    fontSize: '12px',
    color: '#2563eb',
    margin: '0 0 12px',
  },

  unassignedInfo: {
    fontSize: '12px',
    color: '#b45309',
    margin: '0 0 12px',
  },

  controlRow: {
    display: 'flex',
    flexWrap: 'wrap',
    gap: '10px',
    alignItems: 'center',
  },

  select: {
    flex: '1 1 240px',
    minWidth: '0',
    padding: '11px 12px',
    border: '1px solid #cbd5e1',
    borderRadius: '8px',
    background: '#fff',
    color: '#334155',
    fontSize: '13px',
  },

  primaryButton: {
    display: 'inline-flex',
    alignItems: 'center',
    justifyContent: 'center',
    gap: '8px',
    padding: '11px 15px',
    border: 'none',
    borderRadius: '8px',
    background: '#2563eb',
    color: '#fff',
    fontSize: '12px',
    fontWeight: 600,
    cursor: 'pointer',
  },

  notesContainer: {
    marginTop: '16px',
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
    outlineColor: '#2563eb',
  },

  resolvedNotice: {
    marginTop: '12px',
    fontSize: '12px',
    color: '#047857',
  },

  resolutionInfo: {
    marginTop: '12px',
    fontSize: '12px',
    color: '#047857',
    lineHeight: 1.6,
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

  technicianGrid: {
    display: 'grid',
    gridTemplateColumns: 'repeat(auto-fit, minmax(240px, 1fr))',
    gap: '14px',
  },

  technicianCard: {
    display: 'flex',
    alignItems: 'center',
    gap: '14px',
    background: '#fff',
    border: '1px solid #e8edf4',
    borderRadius: '12px',
    padding: '18px',
  },

  technicianIcon: {
    width: '44px',
    height: '44px',
    display: 'grid',
    placeItems: 'center',
    background: '#eff6ff',
    color: '#2563eb',
    borderRadius: '11px',
    flexShrink: 0,
  },

  technicianName: {
    fontSize: '14px',
    margin: '0 0 5px',
  },

  technicianEmail: {
    fontSize: '11px',
    color: '#64748b',
    margin: '0 0 7px',
    overflowWrap: 'anywhere',
  },

  activeLabel: {
    display: 'inline-block',
    padding: '4px 8px',
    background: '#d1fae5',
    color: '#047857',
    borderRadius: '20px',
    fontSize: '10px',
    fontWeight: 700,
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
