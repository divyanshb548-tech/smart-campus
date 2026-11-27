
import { useEffect, useState, type FormEvent } from 'react';

import {
  Building2,
  Plus,
  ArrowLeft,
  RefreshCw,
  Search,
  CheckCircle2,
  AlertCircle,
  Loader2,
  X,
  UserRound,
} from 'lucide-react';

import { auth } from '../lib/firebase';

interface Department {
  id: string;
  name: string;
  code: string;
  description: string;
  status: string;
  coordinatorUid: string | null;
  coordinatorName: string | null;
}

interface Coordinator {
  uid: string;
  name: string;
  email: string;
  department: string;
}

interface DepartmentManagementProps {
  onBack: () => void;
}

const API_BASE_URL = import.meta.env.VITE_API_BASE_URL;

export default function AdminDepartmentManagement({
  onBack,
}: DepartmentManagementProps) {
  const [departments, setDepartments] = useState<Department[]>([]);
  const [coordinators, setCoordinators] = useState<Coordinator[]>([]);
  const [selectedCoordinators, setSelectedCoordinators] = useState<
    Record<string, string>
  >({});
  const [assigningDepartment, setAssigningDepartment] = useState<string | null>(
    null
  );

  const [name, setName] = useState('');
  const [code, setCode] = useState('');
  const [description, setDescription] = useState('');

  const [search, setSearch] = useState('');

  const [showForm, setShowForm] = useState(false);
  const [loading, setLoading] = useState(true);
  const [creating, setCreating] = useState(false);

  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');

  // Get authenticated user's Firebase token.
  const getAuthToken = async () => {
    const currentUser = auth.currentUser;

    if (!currentUser) {
      throw new Error('Please sign in again.');
    }

    return await currentUser.getIdToken();
  };

  // Fetch all departments.
  const fetchDepartments = async () => {
    setLoading(true);
    setError('');

    try {
      const token = await getAuthToken();

      const response = await fetch(
        `${API_BASE_URL}/admin/departments`,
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
          result.message || 'Unable to retrieve departments.'
        );
      }

      setDepartments(result.departments || []);
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : 'Unable to load departments.'
      );
    } finally {
      setLoading(false);
    }
  };

  // Fetch active Department Coordinators.
  const fetchCoordinators = async () => {
    try {
      const token = await getAuthToken();

      const response = await fetch(
        `${API_BASE_URL}/admin/departments/coordinators`,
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
          result.message || 'Unable to retrieve coordinators.'
        );
      }

      setCoordinators(result.coordinators || []);
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : 'Unable to load coordinators.'
      );
    }
  };

  // Load departments and coordinators when page opens.
  useEffect(() => {
    void fetchDepartments();
    void fetchCoordinators();
  }, []);

  // Assign or reassign a coordinator.
  const handleAssignCoordinator = async (department: Department) => {
    const coordinatorUid =
      selectedCoordinators[department.id] ??
      department.coordinatorUid ??
      '';

    if (!coordinatorUid) {
      setError('Please select a coordinator first.');
      return;
    }

    setError('');
    setSuccess('');
    setAssigningDepartment(department.id);

    try {
      const token = await getAuthToken();

      const response = await fetch(
        `${API_BASE_URL}/admin/departments/${encodeURIComponent(
          department.id
        )}/coordinator`,
        {
          method: 'PUT',
          headers: {
            Authorization: `Bearer ${token}`,
            'Content-Type': 'application/json',
          },
          body: JSON.stringify({
            coordinatorUid,
          }),
        }
      );

      const result = await response.json();

      if (!response.ok || !result.success) {
        throw new Error(
          result.message || 'Unable to assign coordinator.'
        );
      }

      setSuccess(
        `Coordinator assigned successfully to ${department.name}.`
      );

      await fetchDepartments();
      await fetchCoordinators();

      setSelectedCoordinators((current) => ({
        ...current,
        [department.id]: coordinatorUid,
      }));
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : 'Unable to assign coordinator.'
      );
    } finally {
      setAssigningDepartment(null);
    }
  };

  // Create a new department.
  const handleCreateDepartment = async (
    event: FormEvent<HTMLFormElement>
  ) => {
    event.preventDefault();

    setError('');
    setSuccess('');
    setCreating(true);

    try {
      const token = await getAuthToken();

      const response = await fetch(
        `${API_BASE_URL}/admin/departments`,
        {
          method: 'POST',
          headers: {
            Authorization: `Bearer ${token}`,
            'Content-Type': 'application/json',
          },
          body: JSON.stringify({
            name,
            code,
            description,
          }),
        }
      );

      const result = await response.json();

      if (!response.ok || !result.success) {
        throw new Error(
          result.message || 'Unable to create department.'
        );
      }

      setSuccess('Department created successfully!');

      setName('');
      setCode('');
      setDescription('');
      setShowForm(false);

      await fetchDepartments();
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : 'Something went wrong.'
      );
    } finally {
      setCreating(false);
    }
  };

  // Search departments.
  const filteredDepartments = departments.filter((department) => {
    const searchText = search.toLowerCase();

    return (
      department.name.toLowerCase().includes(searchText) ||
      department.code.toLowerCase().includes(searchText) ||
      department.description.toLowerCase().includes(searchText)
    );
  });

  return (
    <div style={styles.page}>
      {/* Back Button */}
      <button
        type="button"
        style={styles.backButton}
        onClick={onBack}
      >
        <ArrowLeft size={18} />
        Back to Dashboard
      </button>

      {/* Page Header */}
      <header style={styles.header}>
        <div style={styles.headingGroup}>
          <div style={styles.headingIcon}>
            <Building2 size={27} />
          </div>

          <div>
            <h1 style={styles.title}>
              Department Management
            </h1>

            <p style={styles.subtitle}>
              Create and manage Smart Campus departments.
            </p>
          </div>
        </div>

        <button
          type="button"
          style={styles.addButton}
          onClick={() => {
            setError('');
            setSuccess('');
            setShowForm(true);
          }}
        >
          <Plus size={18} />
          Add Department
        </button>
      </header>

      {/* Success Message */}
      {success && (
        <div style={styles.successMessage}>
          <CheckCircle2 size={19} />
          <span>{success}</span>

          <button
            type="button"
            style={styles.closeMessage}
            onClick={() => setSuccess('')}
          >
            <X size={17} />
          </button>
        </div>
      )}

      {/* Error Message */}
      {error && (
        <div style={styles.errorMessage}>
          <AlertCircle size={19} />
          <span>{error}</span>
        </div>
      )}

      {/* Department Summary */}
      <div style={styles.summaryCard}>
        <div style={styles.summaryIcon}>
          <Building2 size={24} />
        </div>

        <div>
          <p style={styles.summaryLabel}>
            TOTAL DEPARTMENTS
          </p>

          <h2 style={styles.summaryValue}>
            {departments.length}
          </h2>
        </div>
      </div>

      {/* Department List */}
      <section style={styles.section}>
        <div style={styles.sectionHeader}>
          <div>
            <h2 style={styles.sectionTitle}>
              All Departments
            </h2>

            <p style={styles.sectionSubtitle}>
              Departments registered in Smart Campus
            </p>
          </div>

          <button
            type="button"
            style={styles.refreshButton}
            onClick={() => {
              void fetchDepartments();
              void fetchCoordinators();
            }}
            disabled={loading || assigningDepartment !== null}
          >
            <RefreshCw
              size={16}
              style={{
                animation: loading
                  ? 'spin 1s linear infinite'
                  : 'none',
              }}
            />
            Refresh
          </button>
        </div>

        {/* Search */}
        <div style={styles.searchContainer}>
          <Search size={19} color="#64748b" />

          <input
            type="text"
            placeholder="Search departments..."
            value={search}
            onChange={(event) => setSearch(event.target.value)}
            style={styles.searchInput}
          />
        </div>

        {/* Loading */}
        {loading ? (
          <div style={styles.loadingState}>
            <Loader2 size={28} />
            <p>Loading departments...</p>
          </div>
        ) : filteredDepartments.length === 0 ? (
          <div style={styles.emptyState}>
            <Building2 size={38} color="#94a3b8" />

            <h3>
              {departments.length === 0
                ? 'No departments created yet'
                : 'No matching departments'}
            </h3>

            <p>
              {departments.length === 0
                ? 'Click Add Department to create your first department.'
                : 'Try searching with a different name or code.'}
            </p>
          </div>
        ) : (
          <div style={styles.tableWrapper}>
            <table style={styles.table}>
              <thead>
                <tr>
                  <th style={styles.th}>Department Name</th>
                  <th style={styles.th}>Department Code</th>
                  <th style={styles.th}>Coordinator</th>
                  <th style={styles.th}>Assign / Reassign</th>
                  <th style={styles.th}>Status</th>
                </tr>
              </thead>

              <tbody>
                {filteredDepartments.map((department) => (
                  <tr key={department.id}>
                    <td style={styles.td}>
                      <div style={styles.departmentNameCell}>
                        <div style={styles.smallIcon}>
                          <Building2 size={18} />
                        </div>

                        <div>
                          <strong>{department.name}</strong>

                          <p style={styles.description}>
                            {department.description || 'No description'}
                          </p>
                        </div>
                      </div>
                    </td>

                    <td style={styles.td}>
                      <span style={styles.codeBadge}>
                        {department.code.toUpperCase()}
                      </span>
                    </td>

                    <td style={styles.td}>
                      <div style={styles.coordinatorCell}>
                        <UserRound size={16} />
                        <span>
                          {department.coordinatorName || 'Not assigned'}
                        </span>
                      </div>
                    </td>

                    <td style={styles.td}>
                      <div style={styles.assignmentControls}>
                        <select
                          style={styles.coordinatorSelect}
                          value={
                            selectedCoordinators[department.id] ??
                            department.coordinatorUid ??
                            ''
                          }
                          onChange={(event) =>
                            setSelectedCoordinators((current) => ({
                              ...current,
                              [department.id]: event.target.value,
                            }))
                          }
                          disabled={
                            coordinators.length === 0 ||
                            assigningDepartment !== null
                          }
                        >
                          <option value="">
                            Select coordinator
                          </option>

                          {coordinators.map((coordinator) => (
                            <option
                              key={coordinator.uid}
                              value={coordinator.uid}
                            >
                              {coordinator.name} ({coordinator.email})
                            </option>
                          ))}
                        </select>

                        <button
                          type="button"
                          style={styles.assignButton}
                          onClick={() =>
                            void handleAssignCoordinator(department)
                          }
                          disabled={
                            assigningDepartment !== null ||
                            coordinators.length === 0 ||
                            !(
                              selectedCoordinators[department.id] ??
                              department.coordinatorUid
                            )
                          }
                        >
                          {assigningDepartment === department.id
                            ? 'Saving...'
                            : 'Assign'}
                        </button>
                      </div>

                      {coordinators.length === 0 && (
                        <p style={styles.fieldHint}>
                          No active coordinators found. Create one in
                          Manage Users first.
                        </p>
                      )}
                    </td>

                    <td style={styles.td}>
                      <span
                        style={
                          department.status === 'active'
                            ? styles.activeBadge
                            : styles.inactiveBadge
                        }
                      >
                        {department.status}
                      </span>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>

      {/* Create Department Modal */}
      {showForm && (
        <div style={styles.modalOverlay}>
          <div style={styles.modal}>
            <div style={styles.modalHeader}>
              <div>
                <h2 style={styles.modalTitle}>
                  Create Department
                </h2>

                <p style={styles.modalSubtitle}>
                  Enter the new department details.
                </p>
              </div>

              <button
                type="button"
                style={styles.modalClose}
                onClick={() => setShowForm(false)}
                disabled={creating}
              >
                <X size={21} />
              </button>
            </div>

            <form onSubmit={handleCreateDepartment}>
              <div style={styles.field}>
                <label style={styles.label}>
                  Department Name
                </label>

                <input
                  type="text"
                  style={styles.input}
                  placeholder="e.g. Electrical Department"
                  value={name}
                  onChange={(event) => setName(event.target.value)}
                  minLength={2}
                  maxLength={100}
                  required
                  disabled={creating}
                />
              </div>

              <div style={styles.field}>
                <label style={styles.label}>
                  Department Code
                </label>

                <input
                  type="text"
                  style={styles.input}
                  placeholder="e.g. electrical"
                  value={code}
                  onChange={(event) => setCode(event.target.value)}
                  minLength={2}
                  maxLength={20}
                  pattern="[A-Za-z0-9_-]+"
                  title="Use only letters, numbers, hyphens and underscores."
                  required
                  disabled={creating}
                />

                <p style={styles.fieldHint}>
                  Use a unique code without spaces.
                </p>
              </div>

              <div style={styles.field}>
                <label style={styles.label}>
                  Description
                </label>

                <textarea
                  style={styles.textarea}
                  placeholder="Describe the department's responsibilities..."
                  value={description}
                  onChange={(event) =>
                    setDescription(event.target.value)
                  }
                  maxLength={500}
                  rows={4}
                  disabled={creating}
                />
              </div>

              <div style={styles.modalActions}>
                <button
                  type="button"
                  style={styles.cancelButton}
                  onClick={() => setShowForm(false)}
                  disabled={creating}
                >
                  Cancel
                </button>

                <button
                  type="submit"
                  style={styles.submitButton}
                  disabled={creating}
                >
                  {creating ? (
                    <>
                      <Loader2 size={17} />
                      Creating...
                    </>
                  ) : (
                    <>
                      <Plus size={17} />
                      Create Department
                    </>
                  )}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}

// Component styles.
const styles: Record<string, React.CSSProperties> = {
  page: {
    minHeight: '100vh',
    background: '#f5f7fb',
    padding: '32px',
    maxWidth: '1450px',
    margin: '0 auto',
    color: '#172b4d',
    boxSizing: 'border-box',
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
    padding: 0,
  },

  header: {
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'space-between',
    flexWrap: 'wrap',
    gap: '20px',
    marginBottom: '28px',
  },

  headingGroup: {
    display: 'flex',
    alignItems: 'center',
    gap: '15px',
  },

  headingIcon: {
    width: '54px',
    height: '54px',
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

  addButton: {
    display: 'flex',
    alignItems: 'center',
    gap: '9px',
    padding: '13px 19px',
    background: '#17365c',
    color: '#fff',
    border: 'none',
    borderRadius: '9px',
    cursor: 'pointer',
    fontWeight: 600,
  },

  successMessage: {
    display: 'flex',
    alignItems: 'center',
    gap: '10px',
    padding: '13px',
    background: '#ecfdf5',
    color: '#047857',
    borderRadius: '9px',
    marginBottom: '18px',
    fontSize: '13px',
  },

  errorMessage: {
    display: 'flex',
    alignItems: 'center',
    gap: '10px',
    padding: '13px',
    background: '#fef2f2',
    color: '#b91c1c',
    borderRadius: '9px',
    marginBottom: '18px',
    fontSize: '13px',
  },

  closeMessage: {
    marginLeft: 'auto',
    border: 'none',
    background: 'transparent',
    color: 'inherit',
    cursor: 'pointer',
  },

  summaryCard: {
    display: 'flex',
    alignItems: 'center',
    gap: '17px',
    background: '#fff',
    padding: '22px',
    border: '1px solid #e2e8f0',
    borderRadius: '14px',
    marginBottom: '30px',
    width: '260px',
  },

  summaryIcon: {
    width: '48px',
    height: '48px',
    display: 'grid',
    placeItems: 'center',
    background: '#eff6ff',
    color: '#2563eb',
    borderRadius: '12px',
  },

  summaryLabel: {
    fontSize: '10px',
    color: '#64748b',
    fontWeight: 700,
    letterSpacing: '1px',
    margin: 0,
  },

  summaryValue: {
    fontSize: '27px',
    margin: '5px 0 0',
  },

  section: {
    background: '#fff',
    border: '1px solid #e2e8f0',
    borderRadius: '15px',
    padding: '25px',
  },

  sectionHeader: {
    display: 'flex',
    justifyContent: 'space-between',
    alignItems: 'center',
    flexWrap: 'wrap',
    gap: '15px',
    marginBottom: '20px',
  },

  sectionTitle: {
    fontSize: '19px',
    margin: 0,
  },

  sectionSubtitle: {
    fontSize: '13px',
    color: '#64748b',
    marginTop: '6px',
  },

  refreshButton: {
    display: 'flex',
    alignItems: 'center',
    gap: '8px',
    background: '#fff',
    border: '1px solid #dbe3ed',
    borderRadius: '8px',
    padding: '10px 13px',
    color: '#334155',
    cursor: 'pointer',
  },

  searchContainer: {
    display: 'flex',
    alignItems: 'center',
    gap: '10px',
    border: '1px solid #dbe3ed',
    borderRadius: '9px',
    padding: '0 13px',
    maxWidth: '400px',
    marginBottom: '20px',
  },

  searchInput: {
    width: '100%',
    padding: '12px 0',
    border: 'none',
    outline: 'none',
    fontSize: '13px',
    background: 'transparent',
  },

  tableWrapper: {
    width: '100%',
    overflowX: 'auto',
  },

  table: {
    width: '100%',
    borderCollapse: 'collapse',
    textAlign: 'left',
    minWidth: '900px',
  },

  th: {
    padding: '14px',
    background: '#f8fafc',
    color: '#64748b',
    fontSize: '11px',
    fontWeight: 700,
    borderBottom: '1px solid #e2e8f0',
  },

  td: {
    padding: '15px 14px',
    fontSize: '13px',
    borderBottom: '1px solid #f1f5f9',
    color: '#334155',
  },

  departmentNameCell: {
    display: 'flex',
    alignItems: 'center',
    gap: '11px',
  },

  smallIcon: {
    width: '36px',
    height: '36px',
    borderRadius: '9px',
    background: '#eff6ff',
    color: '#2563eb',
    display: 'grid',
    placeItems: 'center',
    flexShrink: 0,
  },

  description: {
    margin: '5px 0 0',
    color: '#94a3b8',
    fontSize: '11px',
  },

  codeBadge: {
    background: '#f1f5f9',
    color: '#334155',
    padding: '6px 9px',
    borderRadius: '6px',
    fontSize: '11px',
    fontWeight: 700,
  },

  coordinatorCell: {
    display: 'flex',
    alignItems: 'center',
    gap: '7px',
  },

  assignmentControls: {
    display: 'flex',
    alignItems: 'center',
    gap: '8px',
    minWidth: '300px',
  },

  coordinatorSelect: {
    padding: '10px',
    border: '1px solid #dbe3ed',
    borderRadius: '8px',
    background: '#fff',
    color: '#334155',
    fontSize: '12px',
    minWidth: '190px',
    flex: 1,
  },

  assignButton: {
    padding: '10px 14px',
    background: '#17365c',
    color: '#fff',
    border: 'none',
    borderRadius: '8px',
    cursor: 'pointer',
    fontWeight: 600,
    fontSize: '12px',
    whiteSpace: 'nowrap',
  },

  activeBadge: {
    display: 'inline-block',
    background: '#ecfdf5',
    color: '#047857',
    padding: '6px 10px',
    borderRadius: '20px',
    fontSize: '11px',
    fontWeight: 600,
  },

  inactiveBadge: {
    display: 'inline-block',
    background: '#fef2f2',
    color: '#b91c1c',
    padding: '6px 10px',
    borderRadius: '20px',
    fontSize: '11px',
    fontWeight: 600,
  },

  loadingState: {
    display: 'flex',
    flexDirection: 'column',
    alignItems: 'center',
    justifyContent: 'center',
    padding: '45px',
    color: '#64748b',
    gap: '10px',
  },

  emptyState: {
    display: 'flex',
    flexDirection: 'column',
    alignItems: 'center',
    textAlign: 'center',
    padding: '45px 20px',
    color: '#64748b',
  },

  modalOverlay: {
    position: 'fixed',
    inset: 0,
    background: 'rgba(15, 23, 42, 0.55)',
    display: 'flex',
    justifyContent: 'center',
    alignItems: 'center',
    padding: '20px',
    zIndex: 1000,
    overflowY: 'auto',
  },

  modal: {
    background: '#fff',
    width: '100%',
    maxWidth: '550px',
    borderRadius: '16px',
    padding: '28px',
    boxShadow: '0 20px 60px rgba(0,0,0,0.2)',
    maxHeight: '90vh',
    overflowY: 'auto',
  },

  modalHeader: {
    display: 'flex',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
    marginBottom: '25px',
  },

  modalTitle: {
    fontSize: '20px',
    margin: 0,
  },

  modalSubtitle: {
    fontSize: '13px',
    color: '#64748b',
    marginTop: '7px',
  },

  modalClose: {
    background: 'transparent',
    border: 'none',
    color: '#64748b',
    cursor: 'pointer',
  },

  field: {
    display: 'flex',
    flexDirection: 'column',
    gap: '8px',
    marginBottom: '19px',
  },

  label: {
    fontSize: '13px',
    fontWeight: 600,
    color: '#334155',
  },

  input: {
    padding: '13px',
    border: '1px solid #dbe3ed',
    borderRadius: '9px',
    outline: 'none',
    fontSize: '13px',
    color: '#172b4d',
    width: '100%',
    boxSizing: 'border-box',
  },

  textarea: {
    padding: '13px',
    border: '1px solid #dbe3ed',
    borderRadius: '9px',
    outline: 'none',
    fontSize: '13px',
    resize: 'vertical',
    fontFamily: 'inherit',
    color: '#172b4d',
    width: '100%',
    boxSizing: 'border-box',
  },

  fieldHint: {
    fontSize: '11px',
    color: '#94a3b8',
    margin: '7px 0 0',
  },

  modalActions: {
    display: 'flex',
    justifyContent: 'flex-end',
    gap: '12px',
    marginTop: '25px',
    flexWrap: 'wrap',
  },

  cancelButton: {
    padding: '12px 18px',
    border: '1px solid #dbe3ed',
    borderRadius: '8px',
    background: '#fff',
    color: '#334155',
    cursor: 'pointer',
    fontWeight: 600,
  },

  submitButton: {
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    gap: '8px',
    padding: '12px 18px',
    border: 'none',
    borderRadius: '8px',
    background: '#17365c',
    color: '#fff',
    cursor: 'pointer',
    fontWeight: 600,
  },
};
