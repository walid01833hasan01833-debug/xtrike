const CATEGORIES = ['Cricket', 'Football', 'Esports', 'Others'];

const DISTRICTS = [
  'Bagerhat', 'Bandarban', 'Barguna', 'Barishal', 'Bhola', 'Bogura', 'Brahmanbaria', 'Chandpur', 'Chattogram',
  'Chuadanga', "Cox's Bazar", 'Cumilla', 'Dhaka', 'Dinajpur', 'Faridpur', 'Feni', 'Gaibandha', 'Gazipur',
  'Gopalganj', 'Habiganj', 'Jamalpur', 'Jashore', 'Jhalokathi', 'Jhenaidah', 'Joypurhat', 'Khagrachhari',
  'Khulna', 'Kishoreganj', 'Kurigram', 'Kushtia', 'Lakshmipur', 'Lalmonirhat', 'Madaripur', 'Magura',
  'Manikganj', 'Meherpur', 'Moulvibazar', 'Munshiganj', 'Mymensingh', 'Naogaon', 'Narail', 'Narayanganj',
  'Narsingdi', 'Natore', 'Netrokona', 'Nilphamari', 'Noakhali', 'Pabna', 'Panchagarh', 'Patuakhali',
  'Pirojpur', 'Rajbari', 'Rajshahi', 'Rangamati', 'Rangpur', 'Satkhira', 'Shariatpur', 'Sherpur',
  'Sirajganj', 'Sunamganj', 'Sylhet', 'Tangail', 'Thakurgaon',
];

const COUNTRIES = [
  'Bangladesh', 'India', 'Pakistan', 'United States', 'United Kingdom', 'Canada', 'Australia',
  'United Arab Emirates', 'Malaysia', 'Singapore', 'Saudi Arabia', 'Qatar', 'Oman', 'Kuwait',
  'Germany', 'France', 'Italy', 'Spain', 'Netherlands', 'Japan', 'South Korea', 'Brazil', 'New Zealand', 'Other',
];

const REGIONS_BY_COUNTRY = {
  Bangladesh: DISTRICTS,
  India: ['Andhra Pradesh', 'Assam', 'Bihar', 'Delhi', 'Goa', 'Gujarat', 'Haryana', 'Karnataka', 'Kerala', 'Madhya Pradesh', 'Maharashtra', 'Odisha', 'Punjab', 'Rajasthan', 'Tamil Nadu', 'Telangana', 'Uttar Pradesh', 'West Bengal'],
  Pakistan: ['Azad Kashmir', 'Balochistan', 'Gilgit-Baltistan', 'Islamabad', 'Khyber Pakhtunkhwa', 'Punjab', 'Sindh'],
  'United States': ['Arizona', 'California', 'Colorado', 'Florida', 'Georgia', 'Illinois', 'Massachusetts', 'Michigan', 'New Jersey', 'New York', 'North Carolina', 'Ohio', 'Pennsylvania', 'Texas', 'Virginia', 'Washington'],
  'United Kingdom': ['England', 'London', 'Midlands', 'North West', 'Scotland', 'South East', 'Wales', 'Northern Ireland'],
  Canada: ['Alberta', 'British Columbia', 'Manitoba', 'New Brunswick', 'Nova Scotia', 'Ontario', 'Quebec', 'Saskatchewan'],
  Australia: ['Australian Capital Territory', 'New South Wales', 'Queensland', 'South Australia', 'Tasmania', 'Victoria', 'Western Australia'],
  'United Arab Emirates': ['Abu Dhabi', 'Ajman', 'Dubai', 'Fujairah', 'Ras Al Khaimah', 'Sharjah', 'Umm Al Quwain'],
  Malaysia: ['Johor', 'Kedah', 'Kelantan', 'Kuala Lumpur', 'Melaka', 'Negeri Sembilan', 'Pahang', 'Penang', 'Perak', 'Sabah', 'Sarawak', 'Selangor'],
  Singapore: ['Central', 'East', 'North', 'North-East', 'West'],
  'Saudi Arabia': ['Al-Qassim', 'Asir', 'Eastern Province', 'Jeddah', 'Madinah', 'Makkah', 'Riyadh', 'Tabuk'],
  Germany: ['Baden-Württemberg', 'Bavaria', 'Berlin', 'Brandenburg', 'Hamburg', 'Hesse', 'Lower Saxony', 'North Rhine-Westphalia', 'Saxony'],
};

const PROFILE_STATUS = ['Pending', 'Approved', 'Rejected'];
const HIRE_STATUS = ['Pending Admin', 'Sent to Player', 'Accepted', 'Declined', 'Completed', 'Cancelled'];
const TOURNAMENT_STATUS = ['Pending', 'Approved', 'Live', 'Completed', 'Rejected'];
const REGISTRATION_STATUS = ['Pending', 'Accepted', 'Rejected'];
const AVAILABILITY = ['Available', 'Busy', 'Unavailable'];
const FORMATS = ['Knockout', 'League', 'Group + Knockout', 'Round Robin', 'Battle Royale', 'Single Match', 'Other'];

module.exports = {
  CATEGORIES, DISTRICTS, COUNTRIES, REGIONS_BY_COUNTRY,
  PROFILE_STATUS, HIRE_STATUS, TOURNAMENT_STATUS, REGISTRATION_STATUS, AVAILABILITY, FORMATS,
};
