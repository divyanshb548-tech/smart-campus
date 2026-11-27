import { useCallback, useEffect, useRef, useState } from 'react';
import {
  AlertCircle,
  CheckCircle2,
  Clock,
  FilePlus2,
  FileText,
  Image as ImageIcon,
  LogOut,
  X,
  RefreshCw,
  Send,
  UserCircle,
} from 'lucide-react';

import { auth } from '../lib/firebase';

const API_BASE_URL = import.meta.env.VITE_API_BASE_URL;

interface ComplaintCategory {
  categoryId: string;
  name: string;
  code: string;
  departmentId: string;
  departmentName: string;
}

interface ComplaintImage {
  path: string;
  contentType?: string;
  uploadedAt?: string;
  signedUrl: string;
}

interface Complaint {
  complaintId: string;
  title: string;
  description: string;
  category: string;
  location: string;
  departmentName?: string | null;
  status: string;
  severity?: string;
  createdAt?: string | { _seconds?: number } | null;
  images?: ComplaintImage[];
}

interface ComplaintPortalProps {
  profile: {
    name: string;
    email: string;
    role: string;
    department: string;
  };
  onLogout: () => void;
}

const initialForm = {
  title: '',
  category: '',
  location: '',
  description: '',
};

function formatDate(value: Complaint['createdAt']) {
  if (!value) return 'Date unavailable';

  let date: Date;

  if (typeof value === 'object' && '_seconds' in value) {
    date = new Date((value._seconds ?? 0) * 1000);
  } else {
    date = new Date(value as string);
  }

  if (Number.isNaN(date.getTime())) return 'Date unavailable';

  return date.toLocaleString('en-IN', {
    dateStyle: 'medium',
    timeStyle: 'short',
  });
}

function getStatusStyle(status: string) {
  switch (status.toLowerCase()) {
    case 'resolved':
      return { color: '#047857', background: '#d1fae5' };
    case 'in_progress':
      return { color: '#6d28d9', background: '#ede9fe' };
    case 'pending':
      return { color: '#b45309', background: '#fef3c7' };
    case 'needs_review':
      return { color: '#b91c1c', background: '#fee2e2' };
    default:
      return { color: '#475569', background: '#e2e8f0' };
  }
}

function displayStatus(status: string) {
  return status
    .replace(/_/g, ' ')
    .replace(/\b\w/g, (letter) => letter.toUpperCase());
}

export default function ComplaintPortal({
  profile,
  onLogout,
}: ComplaintPortalProps) {
  const [categories, setCategories] = useState<ComplaintCategory[]>([]);
  const [complaints, setComplaints] = useState<Complaint[]>([]);
  const [form, setForm] = useState(initialForm);
  const [selectedImage, setSelectedImage] = useState<File | null>(null);
  const imageInputRef = useRef<HTMLInputElement>(null);

  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');
  const [activeTab, setActiveTab] = useState<'submit' | 'history'>('submit');

  const getToken = useCallback(async () => {
    const currentUser = auth.currentUser;

    if (!currentUser) {
      throw new Error('Your session has expired. Please log in again.');
    }

    return currentUser.getIdToken();
  }, []);

  const loadPortalData = useCallback(async () => {
    setLoading(true);
    setError('');

    try {
      const token = await getToken();

      const headers = {
        Authorization: `Bearer ${token}`,
      };

      const [categoryResponse, complaintResponse] = await Promise.all([
        fetch(`${API_BASE_URL}/complaints/categories`, { headers }),
        fetch(`${API_BASE_URL}/complaints/my`, { headers }),
      ]);

      const categoryResult = await categoryResponse.json();
      const complaintResult = await complaintResponse.json();

      if (!categoryResponse.ok || !categoryResult.success) {
        throw new Error(
          categoryResult.message || 'Unable to load complaint categories.'
        );
      }

      if (!complaintResponse.ok || !complaintResult.success) {
        throw new Error(
          complaintResult.message || 'Unable to load your complaints.'
        );
      }

      setCategories(categoryResult.categories ?? []);

      // Fetch temporary signed URLs for images attached to each complaint.
      const complaintItems: Complaint[] = complaintResult.complaints ?? [];

      const complaintsWithImages = await Promise.all(
        complaintItems.map(async (complaint) => {
          try {
            const imageResponse = await fetch(
              `${API_BASE_URL}/complaints/${complaint.complaintId}/images`,
              { headers }
            );

            if (!imageResponse.ok) {
              return { ...complaint, images: [] };
            }

            const imageResult = await imageResponse.json();

            return {
              ...complaint,
              images: imageResult.success ? imageResult.images ?? [] : [],
            };
          } catch {
            return { ...complaint, images: [] };
          }
        })
      );

      setComplaints(complaintsWithImages);
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : 'Unable to connect to the server.'
      );
    } finally {
      setLoading(false);
    }
  }, [getToken]);

  useEffect(() => {
    void loadPortalData();
  }, [loadPortalData]);

  // Validate the selected image.
  const handleImageChange = (
    event: React.ChangeEvent<HTMLInputElement>
  ) => {
    setError('');

    const file = event.target.files?.[0] ?? null;

    if (!file) {
      setSelectedImage(null);
      return;
    }

    const allowedTypes = [
      'image/jpeg',
      'image/png',
      'image/webp',
    ];

    if (!allowedTypes.includes(file.type)) {
      setSelectedImage(null);
      event.target.value = '';
      setError('Please select a JPEG, PNG or WEBP image.');
      return;
    }

    if (file.size > 5 * 1024 * 1024) {
      setSelectedImage(null);
      event.target.value = '';
      setError('Image size must not exceed 5 MB.');
      return;
    }

    setSelectedImage(file);
  };

  // Submit complaint and upload optional photograph.
  const handleSubmit = async (
    event: React.FormEvent<HTMLFormElement>
  ) => {
    event.preventDefault();

    setError('');
    setSuccess('');

    if (!form.category) {
      setError('Please select a complaint category.');
      return;
    }

    setSubmitting(true);

    try {
      const token = await getToken();

      // Create the complaint first.
      const response = await fetch(`${API_BASE_URL}/complaints`, {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${token}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify(form),
      });

      const result = await response.json();

      if (!response.ok || !result.success) {
        throw new Error(
          result.message || 'Unable to submit complaint.'
        );
      }

      const complaintId = result.complaint?.complaintId;

      if (!complaintId) {
        throw new Error(
          'The complaint was submitted, but the server did not return its ID. Please refresh your complaint history.'
        );
      }

      let successMessage =
        result.message || 'Complaint submitted successfully.';

      // Upload the optional image after creating the complaint.
      if (selectedImage) {
        const imageFormData = new FormData();
        imageFormData.append('image', selectedImage);

        try {
          const imageResponse = await fetch(
            `${API_BASE_URL}/complaints/${complaintId}/images`,
            {
              method: 'POST',
              headers: {
                Authorization: `Bearer ${token}`,
              },
              body: imageFormData,
            }
          );

          const imageResult = await imageResponse.json();

          if (!imageResponse.ok || !imageResult.success) {
            throw new Error(
              imageResult.message || 'Image upload failed.'
            );
          }

          successMessage += ' Photograph uploaded successfully.';
        } catch (imageError) {
          const imageMessage =
            imageError instanceof Error
              ? imageError.message
              : 'Image upload failed.';

          setError(
            `Your complaint was submitted successfully, but the photograph could not be uploaded: ${imageMessage}`
          );
        }
      }

      setSuccess(successMessage);
      setForm(initialForm);
      setSelectedImage(null);

      if (imageInputRef.current) {
        imageInputRef.current.value = '';
      }

      await loadPortalData();
      setActiveTab('history');
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : 'Unable to submit your complaint.'
      );
    } finally {
      setSubmitting(false);
    }
  };

  const pendingCount = complaints.filter(
    (item) =>
      item.status === 'pending' || item.status === 'needs_review'
  ).length;

  const progressCount = complaints.filter(
    (item) => item.status === 'in_progress'
  ).length;

  const resolvedCount = complaints.filter(
    (item) => item.status === 'resolved'
  ).length;

  return (
    <div style={styles.page}>
      <header style={styles.header}>
        <div>
          <p style={styles.eyebrow}>SMART CAMPUS MANAGEMENT SYSTEM</p>
          <h1 style={styles.heading}>Complaint Portal</h1>
          <p style={styles.subtitle}>
            Report campus issues and track their resolution.
          </p>
        </div>

        <div style={styles.headerActions}>
          <div style={styles.userInfo}>
            <UserCircle size={21} />
            <div>
              <strong>{profile.name}</strong>
              <span>{profile.role}</span>
            </div>
          </div>

          <button style={styles.logoutButton} onClick={onLogout}>
            <LogOut size={17} />
            Logout
          </button>
        </div>
      </header>

      <section style={styles.welcome}>
        <div>
          <p style={styles.welcomeLabel}>WELCOME TO SMART CAMPUS</p>
          <h2>Hello, {profile.name}!</h2>
          <p>
            Help us maintain a better campus by reporting infrastructure
            issues. You can track the progress of every complaint here.
          </p>
        </div>
        <FileText size={58} />
      </section>

      <section style={styles.statsGrid}>
        <StatCard
          title="Total Complaints"
          value={complaints.length}
          icon={<FileText size={21} />}
          color="#2563eb"
          background="#eff6ff"
        />

        <StatCard
          title="Pending"
          value={pendingCount}
          icon={<Clock size={21} />}
          color="#b45309"
          background="#fffbeb"
        />

        <StatCard
          title="In Progress"
          value={progressCount}
          icon={<RefreshCw size={21} />}
          color="#7c3aed"
          background="#f5f3ff"
        />

        <StatCard
          title="Resolved"
          value={resolvedCount}
          icon={<CheckCircle2 size={21} />}
          color="#059669"
          background="#ecfdf5"
        />
      </section>

      <div style={styles.tabs}>
        <button
          style={activeTab === 'submit' ? styles.activeTab : styles.tab}
          onClick={() => {
            setActiveTab('submit');
            setError('');
            setSuccess('');
          }}
        >
          <FilePlus2 size={17} />
          Submit Complaint
        </button>

        <button
          style={activeTab === 'history' ? styles.activeTab : styles.tab}
          onClick={() => {
            setActiveTab('history');
            setError('');
            setSuccess('');
          }}
        >
          <ClipboardIcon />
          My Complaints ({complaints.length})
        </button>
      </div>

      {error && (
        <div style={styles.errorMessage}>
          <AlertCircle size={18} />
          {error}
        </div>
      )}

      {success && (
        <div style={styles.successMessage}>
          <CheckCircle2 size={18} />
          {success}
        </div>
      )}

      {loading ? (
        <div style={styles.loading}>
          <RefreshCw size={25} />
          <p>Loading your complaint portal...</p>
        </div>
      ) : activeTab === 'submit' ? (
        <section style={styles.panel}>
          <div style={styles.panelHeader}>
            <h2>Report a Campus Issue</h2>
            <p>
              Provide accurate details so the concerned team can assist you.
            </p>
          </div>

          {categories.length === 0 ? (
            <div style={styles.emptyMessage}>
              No active complaint categories are available. Please contact
              the administrator.
            </div>
          ) : (
            <form onSubmit={handleSubmit} style={styles.form}>
              <div style={styles.field}>
                <label htmlFor="complaint-title">
                  Complaint Title *
                </label>

                <input
                  id="complaint-title"
                  value={form.title}
                  onChange={(event) =>
                    setForm({ ...form, title: event.target.value })
                  }
                  placeholder="e.g. Electrical issue in classroom"
                  minLength={5}
                  maxLength={150}
                  required
                />
              </div>

              <div style={styles.field}>
                <label htmlFor="complaint-category">
                  Category *
                </label>

                <select
                  id="complaint-category"
                  value={form.category}
                  onChange={(event) =>
                    setForm({ ...form, category: event.target.value })
                  }
                  required
                >
                  <option value="">Select complaint category</option>

                  {categories.map((category) => (
                    <option
                      key={category.categoryId}
                      value={category.code}
                    >
                      {category.name} — {category.departmentName}
                    </option>
                  ))}
                </select>
              </div>

              <div style={styles.field}>
                <label htmlFor="complaint-location">
                  Location *
                </label>

                <input
                  id="complaint-location"
                  value={form.location}
                  onChange={(event) =>
                    setForm({ ...form, location: event.target.value })
                  }
                  placeholder="e.g. Block A, Room 204"
                  minLength={3}
                  maxLength={200}
                  required
                />
              </div>

              <div style={styles.field}>
                <label htmlFor="complaint-description">
                  Description *
                </label>

                <textarea
                  id="complaint-description"
                  value={form.description}
                  onChange={(event) =>
                    setForm({ ...form, description: event.target.value })
                  }
                  placeholder="Describe the issue in detail..."
                  minLength={10}
                  maxLength={2000}
                  rows={5}
                  required
                />

                <span style={styles.hint}>
                  Minimum 10 characters, maximum 2000 characters.
                </span>
              </div>

              {/* Optional image upload */}
              <div style={styles.field}>
                <label htmlFor="complaint-image">
                  Attach Photograph (Optional)
                </label>

                <input
                  ref={imageInputRef}
                  id="complaint-image"
                  type="file"
                  accept="image/jpeg,image/png,image/webp"
                  onChange={handleImageChange}
                  disabled={submitting}
                  style={styles.fileInput}
                />

                <span style={styles.hint}>
                  JPEG, PNG or WEBP. Maximum file size: 5 MB.
                </span>

                {selectedImage && (
                  <div style={styles.selectedFile}>
                    <ImageIcon size={17} />
                    <span>{selectedImage.name}</span>

                    <button
                      type="button"
                      style={styles.removeFileButton}
                      onClick={() => {
                        setSelectedImage(null);

                        if (imageInputRef.current) {
                          imageInputRef.current.value = '';
                        }
                      }}
                      aria-label="Remove selected photograph"
                    >
                      <X size={16} />
                    </button>
                  </div>
                )}
              </div>

              <button
                type="submit"
                style={styles.submitButton}
                disabled={submitting}
              >
                <Send size={17} />
                {submitting ? 'Submitting...' : 'Submit Complaint'}
              </button>
            </form>
          )}
        </section>
      ) : (
        <section style={styles.panel}>
          <div style={styles.panelHeader}>
            <div>
              <h2>My Complaints</h2>
              <p>Track the progress of your submitted complaints.</p>
            </div>

            <button
              style={styles.refreshButton}
              onClick={() => void loadPortalData()}
            >
              <RefreshCw size={16} />
              Refresh
            </button>
          </div>

          {complaints.length === 0 ? (
            <div style={styles.emptyState}>
              <FileText size={38} />
              <h3>No complaints submitted yet</h3>
              <p>Your submitted complaints will appear here.</p>

              <button
                style={styles.submitButton}
                onClick={() => setActiveTab('submit')}
              >
                Submit Your First Complaint
              </button>
            </div>
          ) : (
            <div style={styles.complaintList}>
              {complaints.map((complaint) => (
                <article
                  key={complaint.complaintId}
                  style={styles.complaintCard}
                >
                  <div style={styles.complaintTop}>
                    <div>
                      <h3>{complaint.title}</h3>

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

                  <div style={styles.complaintDetails}>
                    <span>
                      Category: {complaint.category.replace(/_/g, ' ')}
                    </span>

                    <span>Location: {complaint.location}</span>

                    <span>
                      Department: {complaint.departmentName || 'Under review'}
                    </span>

                    <span>
                      Submitted: {formatDate(complaint.createdAt)}
                    </span>
                  </div>

                  {complaint.images && complaint.images.length > 0 && (
                    <div style={styles.complaintImages}>
                      <strong>Attached Photograph(s)</strong>

                      <div style={styles.imageGrid}>
                        {complaint.images.map((image) => (
                          <a
                            key={image.path}
                            href={image.signedUrl}
                            target="_blank"
                            rel="noreferrer"
                            title="Open photograph"
                          >
                            <img
                              src={image.signedUrl}
                              alt="Photograph attached to complaint"
                              style={styles.imageThumbnail}
                              loading="lazy"
                            />
                          </a>
                        ))}
                      </div>
                    </div>
                  )}
                </article>
              ))}
            </div>
          )}
        </section>
      )}

      <footer style={styles.footer}>
        <span>Smart Campus · Student & Staff Portal</span>
        <span>{profile.email}</span>
      </footer>
    </div>
  );
}

function ClipboardIcon() {
  return <FileText size={17} />;
}

function StatCard({
  title,
  value,
  icon,
  color,
  background,
}: {
  title: string;
  value: number;
  icon: React.ReactNode;
  color: string;
  background: string;
}) {
  return (
    <article style={styles.statCard}>
      <div
        style={{
          ...styles.statIcon,
          color,
          background,
        }}
      >
        {icon}
      </div>

      <p>{title}</p>
      <h3>{value}</h3>
    </article>
  );
}

const styles: Record<string, React.CSSProperties> = {
  page: {
    maxWidth: '1400px',
    margin: '0 auto',
    padding: '30px',
    color: '#172b4d',
    fontFamily: 'Arial, sans-serif',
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
    letterSpacing: '1.4px',
  },

  heading: {
    fontSize: '28px',
    margin: '8px 0',
  },

  subtitle: {
    color: '#64748b',
    fontSize: '14px',
  },

  headerActions: {
    display: 'flex',
    alignItems: 'center',
    gap: '12px',
    flexWrap: 'wrap',
  },

  userInfo: {
    display: 'flex',
    alignItems: 'center',
    gap: '9px',
    padding: '9px 13px',
    border: '1px solid #e2e8f0',
    borderRadius: '10px',
    background: '#fff',
  },

  logoutButton: {
    display: 'flex',
    alignItems: 'center',
    gap: '8px',
    padding: '11px 15px',
    background: '#fff',
    border: '1px solid #fecaca',
    color: '#dc2626',
    borderRadius: '9px',
    cursor: 'pointer',
  },

  welcome: {
    display: 'flex',
    justifyContent: 'space-between',
    alignItems: 'center',
    gap: '20px',
    padding: '30px',
    borderRadius: '16px',
    color: '#fff',
    background: 'linear-gradient(115deg, #17365d, #2563a6)',
    marginBottom: '25px',
  },

  welcomeLabel: {
    color: '#bfdbfe',
    fontSize: '11px',
    fontWeight: 700,
    letterSpacing: '1px',
  },

  statsGrid: {
    display: 'grid',
    gridTemplateColumns: 'repeat(auto-fit, minmax(190px, 1fr))',
    gap: '15px',
    marginBottom: '30px',
  },

  statCard: {
    padding: '19px',
    border: '1px solid #e8edf4',
    borderRadius: '13px',
    background: '#fff',
  },

  statIcon: {
    width: '42px',
    height: '42px',
    borderRadius: '11px',
    display: 'grid',
    placeItems: 'center',
  },

  tabs: {
    display: 'flex',
    gap: '12px',
    borderBottom: '1px solid #e2e8f0',
    marginBottom: '22px',
    flexWrap: 'wrap',
  },

  tab: {
    display: 'flex',
    alignItems: 'center',
    gap: '8px',
    padding: '13px 17px',
    background: 'transparent',
    border: 'none',
    color: '#64748b',
    cursor: 'pointer',
  },

  activeTab: {
    display: 'flex',
    alignItems: 'center',
    gap: '8px',
    padding: '13px 17px',
    background: 'transparent',
    border: 'none',
    borderBottom: '3px solid #2563eb',
    color: '#2563eb',
    fontWeight: 700,
    cursor: 'pointer',
  },

  panel: {
    background: '#fff',
    border: '1px solid #e8edf4',
    borderRadius: '15px',
    padding: '25px',
    marginBottom: '30px',
  },

  panelHeader: {
    display: 'flex',
    justifyContent: 'space-between',
    alignItems: 'center',
    gap: '15px',
    flexWrap: 'wrap',
    marginBottom: '22px',
  },

  form: {
    display: 'grid',
    gap: '19px',
    maxWidth: '800px',
  },

  field: {
    display: 'grid',
    gap: '8px',
  },

  hint: {
    fontSize: '11px',
    color: '#94a3b8',
  },

  fileInput: {
    width: '100%',
    padding: '11px',
    border: '1px dashed #cbd5e1',
    borderRadius: '9px',
    background: '#f8fafc',
    color: '#334155',
    cursor: 'pointer',
  },

  selectedFile: {
    display: 'flex',
    alignItems: 'center',
    gap: '9px',
    padding: '10px 12px',
    borderRadius: '8px',
    background: '#eff6ff',
    color: '#1d4ed8',
    fontSize: '13px',
  },

  removeFileButton: {
    display: 'grid',
    placeItems: 'center',
    marginLeft: 'auto',
    padding: '4px',
    border: 'none',
    borderRadius: '5px',
    background: 'transparent',
    color: '#1d4ed8',
    cursor: 'pointer',
  },

  complaintImages: {
    display: 'grid',
    gap: '10px',
    marginTop: '15px',
    color: '#334155',
    fontSize: '13px',
  },

  imageGrid: {
    display: 'flex',
    flexWrap: 'wrap',
    gap: '10px',
  },

  imageThumbnail: {
    width: '120px',
    height: '90px',
    objectFit: 'cover',
    borderRadius: '8px',
    border: '1px solid #e2e8f0',
    display: 'block',
  },

  submitButton: {
    display: 'inline-flex',
    alignItems: 'center',
    justifyContent: 'center',
    gap: '9px',
    padding: '13px 20px',
    border: 'none',
    borderRadius: '9px',
    background: '#2563eb',
    color: '#fff',
    fontWeight: 600,
    cursor: 'pointer',
  },

  refreshButton: {
    display: 'flex',
    alignItems: 'center',
    gap: '7px',
    padding: '9px 13px',
    border: '1px solid #e2e8f0',
    borderRadius: '8px',
    background: '#fff',
    cursor: 'pointer',
  },

  complaintList: {
    display: 'grid',
    gap: '15px',
  },

  complaintCard: {
    padding: '19px',
    border: '1px solid #e2e8f0',
    borderRadius: '12px',
  },

  complaintTop: {
    display: 'flex',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
    gap: '12px',
    flexWrap: 'wrap',
  },

  complaintId: {
    color: '#94a3b8',
    fontSize: '11px',
  },

  complaintDescription: {
    color: '#475569',
    fontSize: '13px',
    lineHeight: 1.6,
  },

  complaintDetails: {
    display: 'flex',
    flexWrap: 'wrap',
    gap: '12px 20px',
    color: '#64748b',
    fontSize: '12px',
  },

  statusBadge: {
    padding: '6px 10px',
    borderRadius: '20px',
    fontSize: '11px',
    fontWeight: 700,
  },

  emptyState: {
    padding: '45px 15px',
    textAlign: 'center',
    color: '#64748b',
  },

  emptyMessage: {
    padding: '18px',
    background: '#fffbeb',
    borderRadius: '9px',
    color: '#92400e',
  },

  errorMessage: {
    display: 'flex',
    gap: '10px',
    alignItems: 'center',
    padding: '13px',
    marginBottom: '15px',
    borderRadius: '9px',
    background: '#fee2e2',
    color: '#b91c1c',
  },

  successMessage: {
    display: 'flex',
    gap: '10px',
    alignItems: 'center',
    padding: '13px',
    marginBottom: '15px',
    borderRadius: '9px',
    background: '#d1fae5',
    color: '#047857',
  },

  loading: {
    display: 'grid',
    placeItems: 'center',
    gap: '12px',
    padding: '50px',
    color: '#64748b',
  },

  footer: {
    display: 'flex',
    justifyContent: 'space-between',
    flexWrap: 'wrap',
    gap: '10px',
    paddingTop: '20px',
    borderTop: '1px solid #e2e8f0',
    color: '#94a3b8',
    fontSize: '12px',
  },
};