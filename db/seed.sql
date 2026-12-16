-- Fictional seed data for DeskMate (E101 - E108)
-- Only fictional data is used.

INSERT INTO employees (employee_id, full_name, email, department, role, location, manager_id, joined_date)
VALUES
    ('E101', 'Aarav Mehta', 'aarav.mehta@deskmate-demo.example.com', 'Engineering', 'Staff Backend Engineer', 'Bengaluru', 'E105', '2022-03-14'),
    ('E102', 'Priya Nair', 'priya.nair@deskmate-demo.example.com', 'Product', 'Senior Product Manager', 'Bengaluru', 'E105', '2023-01-09'),
    ('E103', 'Rohan Kulkarni', 'rohan.kulkarni@deskmate-demo.example.com', 'IT Operations', 'Systems Administrator', 'Pune', 'E106', '2021-07-19'),
    ('E104', 'Ananya Iyer', 'ananya.iyer@deskmate-demo.example.com', 'People Ops', 'HR Business Partner', 'Hyderabad', 'E106', '2022-11-02'),
    ('E105', 'Vikram Rao', 'vikram.rao@deskmate-demo.example.com', 'Engineering', 'VP of Engineering', 'Bengaluru', NULL, '2020-02-10'),
    ('E106', 'Sneha Kapoor', 'sneha.kapoor@deskmate-demo.example.com', 'Operations', 'Head of Workplace & IT', 'Mumbai', NULL, '2020-06-15'),
    ('E107', 'Kabir Sharma', 'kabir.sharma@deskmate-demo.example.com', 'Design', 'Product Designer', 'Gurugram', 'E102', '2024-04-01'),
    ('E108', 'Meera Krishnan', 'meera.krishnan@deskmate-demo.example.com', 'Data', 'Analytics Engineer', 'Chennai', 'E101', '2023-08-21')
ON CONFLICT (employee_id) DO NOTHING;

-- E102 has 24 annual days, 9 used -> 15 remaining
INSERT INTO leave_balances (employee_id, annual_total, annual_used, sick_total, sick_used, wfh_weekly_limit)
VALUES
    ('E101', 24, 6, 12, 2, 2),
    ('E102', 24, 9, 12, 1, 2),
    ('E103', 24, 12, 12, 3, 2),
    ('E104', 24, 4, 12, 0, 2),
    ('E105', 24, 10, 12, 2, 2),
    ('E106', 24, 5, 12, 1, 2),
    ('E107', 24, 2, 12, 0, 2),
    ('E108', 24, 8, 12, 4, 2)
ON CONFLICT (employee_id) DO NOTHING;

INSERT INTO it_assets (asset_id, employee_id, asset_type, model, serial_number, assigned_date, status)
VALUES
    ('AST-1001', 'E101', 'Laptop', 'MacBook Pro 14 M3 Pro', 'SN-MBP-E101-991', '2023-12-01', 'active'),
    ('AST-1002', 'E101', 'Monitor', 'Dell UltraSharp U2723QE', 'SN-MON-E101-442', '2023-12-01', 'active'),
    ('AST-1003', 'E102', 'Laptop', 'MacBook Air 15 M3', 'SN-MBA-E102-310', '2024-02-12', 'active'),
    ('AST-1004', 'E103', 'Laptop', 'ThinkPad X1 Carbon Gen 11', 'SN-TPX-E103-778', '2023-06-20', 'active'),
    ('AST-1005', 'E104', 'Laptop', 'MacBook Air 13 M2', 'SN-MBA-E104-552', '2023-03-10', 'active'),
    ('AST-1006', 'E105', 'Laptop', 'MacBook Pro 16 M3 Max', 'SN-MBP-E105-104', '2024-01-15', 'active'),
    ('AST-1007', 'E106', 'Laptop', 'ThinkPad T14s Gen 4', 'SN-TPT-E106-883', '2023-09-05', 'active'),
    ('AST-1008', 'E107', 'Laptop', 'MacBook Pro 14 M3', 'SN-MBP-E107-229', '2024-04-02', 'active'),
    ('AST-1009', 'E108', 'Laptop', 'ThinkPad X1 Carbon Gen 11', 'SN-TPX-E108-615', '2023-08-22', 'active')
ON CONFLICT (asset_id) DO NOTHING;

INSERT INTO tickets (ticket_id, employee_id, category, summary, status)
VALUES
    ('TKT-1001', 'E101', 'IT', 'Requesting Docker Desktop license renewal for local dev.', 'open'),
    ('TKT-1002', 'E107', 'HR', 'Need employment verification letter for apartment lease.', 'resolved')
ON CONFLICT (ticket_id) DO NOTHING;
